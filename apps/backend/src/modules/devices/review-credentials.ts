import { createHash, randomBytes } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { asc, count, desc, eq } from 'drizzle-orm';
import { deviceReviewTokens, deviceTokens, syncDatabase } from '@homora/db';

const PREFIX = 'hmr_';
const LIMIT = 20;
const LAST_USED_RESOLUTION_MS = 60_000;
const hash = (token: string) => createHash('sha256').update(token).digest('hex');

/** Owns credentials distinct from the read-only token shared with Wear OS. */
export function createDeviceReviewStore(sqlite: DatabaseSync, now: () => number = Date.now) {
  const db = syncDatabase(sqlite);
  return {
    list() {
      return db
        .select({
          id: deviceReviewTokens.id,
          deviceId: deviceReviewTokens.deviceId,
          name: deviceReviewTokens.name,
          createdAt: deviceReviewTokens.createdAt,
          lastUsedAt: deviceReviewTokens.lastUsedAt,
        })
        .from(deviceReviewTokens)
        .orderBy(desc(deviceReviewTokens.createdAt), asc(deviceReviewTokens.id))
        .all();
    },
    issue(deviceId: string, name: string) {
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        if (
          !db
            .select({ id: deviceTokens.id })
            .from(deviceTokens)
            .where(eq(deviceTokens.id, deviceId))
            .get()
        )
          throw new Error('Device unavailable');
        if ((db.select({ n: count() }).from(deviceReviewTokens).get()?.n ?? 0) >= LIMIT)
          throw new Error('Review credential limit reached');
        const id = randomBytes(16).toString('hex');
        const token = PREFIX + randomBytes(32).toString('base64url');
        const createdAt = now();
        db.insert(deviceReviewTokens)
          .values({ id, deviceId, name, tokenHash: hash(token), createdAt })
          .run();
        sqlite.exec('COMMIT');
        return { id, deviceId, name, createdAt, lastUsedAt: null, token };
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
    authenticate(token: string): string | null {
      if (!token.startsWith(PREFIX) || token.length > 128) return null;
      const row = db
        .select({ id: deviceReviewTokens.id, lastUsedAt: deviceReviewTokens.lastUsedAt })
        .from(deviceReviewTokens)
        .where(eq(deviceReviewTokens.tokenHash, hash(token)))
        .get();
      if (!row) return null;
      const at = now();
      if (row.lastUsedAt === null || at - row.lastUsedAt >= LAST_USED_RESOLUTION_MS)
        db.update(deviceReviewTokens)
          .set({ lastUsedAt: at })
          .where(eq(deviceReviewTokens.id, row.id))
          .run();
      return row.id;
    },
    belongsTo(id: string, deviceId: string) {
      return (
        db
          .select({ deviceId: deviceReviewTokens.deviceId })
          .from(deviceReviewTokens)
          .where(eq(deviceReviewTokens.id, id))
          .get()?.deviceId === deviceId
      );
    },
    revoke(id: string) {
      return db.delete(deviceReviewTokens).where(eq(deviceReviewTokens.id, id)).run().changes > 0;
    },
  };
}
