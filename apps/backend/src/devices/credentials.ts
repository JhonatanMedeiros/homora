import { createHash, randomBytes } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { DEVICE_LIMIT, type Device, type IssuedDevice } from '@homora/shared';

const TOKEN_PREFIX = 'hmd_';
/** How often the last use is written, so that polling apps do not write on every request. */
const LAST_USED_RESOLUTION_MS = 60_000;

const hash = (value: string) => createHash('sha256').update(value).digest('hex');

export class DeviceLimitError extends Error {}

/** Owns the read-only credentials of the phone and watch apps. */
export function createDeviceStore(sqlite: DatabaseSync, now: () => number = Date.now) {
  const columns = 'id,name,created_at AS createdAt,last_used_at AS lastUsedAt';
  return {
    list(): Device[] {
      return sqlite
        .prepare(`SELECT ${columns} FROM device_tokens ORDER BY created_at DESC,id`)
        .all() as Device[];
    },
    issue(name: string): IssuedDevice {
      const { n } = sqlite.prepare('SELECT COUNT(*) AS n FROM device_tokens').get() as {
        n: number;
      };
      if (n >= DEVICE_LIMIT) throw new DeviceLimitError();
      const id = randomBytes(16).toString('hex');
      const token = `${TOKEN_PREFIX}${randomBytes(32).toString('base64url')}`;
      const createdAt = now();
      sqlite
        .prepare('INSERT INTO device_tokens(id,name,token_hash,created_at) VALUES(?,?,?,?)')
        .run(id, name, hash(token), createdAt);
      return { id, name, createdAt, lastUsedAt: null, token };
    },
    authenticate(token: string): boolean {
      if (!token.startsWith(TOKEN_PREFIX) || token.length > 128) return false;
      const row = sqlite
        .prepare('SELECT id,last_used_at AS lastUsedAt FROM device_tokens WHERE token_hash=?')
        .get(hash(token)) as { id: string; lastUsedAt: number | null } | undefined;
      if (!row) return false;
      const at = now();
      if (row.lastUsedAt === null || at - row.lastUsedAt >= LAST_USED_RESOLUTION_MS)
        sqlite.prepare('UPDATE device_tokens SET last_used_at=? WHERE id=?').run(at, row.id);
      return true;
    },
    revoke(id: string): boolean {
      return sqlite.prepare('DELETE FROM device_tokens WHERE id=?').run(id).changes > 0;
    },
  };
}
