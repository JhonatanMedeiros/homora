import type { DatabaseSync } from 'node:sqlite';
import { count, eq, like } from 'drizzle-orm';
import { account, oidcSettings, syncDatabase, user } from '@homora/db';

/** The reads of the sign-in tables that Homora makes itself (Better Auth owns the writes). */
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
    /** The provider saved in the interface, its unsaved draft and the sign-in preferences. */
    oidcSettings: () =>
      db
        .select({
          provider: oidcSettings.provider,
          draft: oidcSettings.draft,
          preferences: oidcSettings.preferences,
        })
        .from(oidcSettings)
        .where(eq(oidcSettings.id, 1))
        .get(),
  };
}
