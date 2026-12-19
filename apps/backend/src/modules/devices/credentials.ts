import { createHash, randomBytes } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { asc, count, desc, eq } from 'drizzle-orm';
import { deviceTokens, syncDatabase } from '@homora/db';
import { DEVICE_LIMIT, type Device, type IssuedDevice } from '@homora/shared';

const TOKEN_PREFIX = 'hmd_';
/** How often the last use is written, so that polling apps do not write on every request. */
const LAST_USED_RESOLUTION_MS = 60_000;

const hash = (value: string) => createHash('sha256').update(value).digest('hex');

export class DeviceLimitError extends Error {}

/** Owns the read-only credentials of the phone and watch apps. */
export function createDeviceStore(sqlite: DatabaseSync, now: () => number = Date.now) {
  const db = syncDatabase(sqlite);
  return {
    list(): Device[] {
      return db
        .select({
          id: deviceTokens.id,
          name: deviceTokens.name,
          createdAt: deviceTokens.createdAt,
          lastUsedAt: deviceTokens.lastUsedAt,
        })
        .from(deviceTokens)
        .orderBy(desc(deviceTokens.createdAt), asc(deviceTokens.id))
        .all();
    },
    issue(name: string): IssuedDevice {
      if ((db.select({ n: count() }).from(deviceTokens).get()?.n ?? 0) >= DEVICE_LIMIT)
        throw new DeviceLimitError();
      const id = randomBytes(16).toString('hex');
      const token = `${TOKEN_PREFIX}${randomBytes(32).toString('base64url')}`;
      const createdAt = now();
      sqlite
        .prepare('INSERT INTO device_tokens(id,name,token_hash,created_at) VALUES(?,?,?,?)')
        .run(id, name, hash(token), createdAt);
      return { id, name, createdAt, lastUsedAt: null, token };
    },
    /** The id of the device the token belongs to, or null. */
    authenticate(token: string): string | null {
      if (!token.startsWith(TOKEN_PREFIX) || token.length > 128) return null;
      const row = db
        .select({ id: deviceTokens.id, lastUsedAt: deviceTokens.lastUsedAt })
        .from(deviceTokens)
        .where(eq(deviceTokens.tokenHash, hash(token)))
        .get();
      if (!row) return null;
      const at = now();
      if (row.lastUsedAt === null || at - row.lastUsedAt >= LAST_USED_RESOLUTION_MS)
        sqlite.prepare('UPDATE device_tokens SET last_used_at=? WHERE id=?').run(at, row.id);
      return row.id;
    },
    revoke(id: string): boolean {
      return sqlite.prepare('DELETE FROM device_tokens WHERE id=?').run(id).changes > 0;
    },
  };
}
