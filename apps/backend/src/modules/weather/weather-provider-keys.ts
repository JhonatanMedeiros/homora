import type { DatabaseSync } from 'node:sqlite';
import { eq } from 'drizzle-orm';
import { syncDatabase, weatherProviders } from '@homora/db';

/** The sealed API key of each keyed weather provider; the vault seals and opens it. */
export function weatherProviderKeys(sqlite: DatabaseSync) {
  const db = syncDatabase(sqlite);
  return {
    sealed: (provider: string) =>
      db
        .select({ secretRef: weatherProviders.secretRef })
        .from(weatherProviders)
        .where(eq(weatherProviders.provider, provider))
        .get()?.secretRef,
    save: (provider: string, sealed: string, at: number) => {
      db.insert(weatherProviders)
        .values({ provider, secretRef: sealed, updatedAt: at })
        .onConflictDoUpdate({
          target: weatherProviders.provider,
          set: { secretRef: sealed, updatedAt: at },
        })
        .run();
    },
    remove: (provider: string) =>
      db.delete(weatherProviders).where(eq(weatherProviders.provider, provider)).run().changes > 0,
  };
}
