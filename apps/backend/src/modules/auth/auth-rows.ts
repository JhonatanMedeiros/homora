import type { DatabaseSync } from 'node:sqlite';
import { count, like } from 'drizzle-orm';
import { account, syncDatabase, user } from '@homora/db';

/** The reads of Better Auth's tables that Homora makes itself. */
export function authRows(sqlite: DatabaseSync) {
  const db = syncDatabase(sqlite);
  return {
    countUsers: () => db.select({ n: count() }).from(user).get()?.n ?? 0,
    /** The linked OIDC identities; they outlive the configuration that created them. */
    oidcLinks: () =>
      db
        .select({
          id: account.id,
          providerId: account.providerId,
          userId: account.userId,
          createdAt: account.createdAt,
        })
        .from(account)
        .where(like(account.providerId, 'oidc-%'))
        .all(),
  };
}
