import type { DatabaseSync } from 'node:sqlite';
import { eq, sql } from 'drizzle-orm';
import { configVersion, syncDatabase } from '@homora/db';

/**
 * The configuration version: every change to cards, groups, pages or widgets bumps it, so a
 * preview or a proposal can tell that what it was made against has changed.
 */
export function readConfigVersion(sqlite: DatabaseSync) {
  return (
    syncDatabase(sqlite)
      .select({ version: configVersion.version })
      .from(configVersion)
      .where(eq(configVersion.id, 1))
      .get()?.version ?? 0
  );
}

export function bumpConfigVersion(sqlite: DatabaseSync) {
  syncDatabase(sqlite)
    .update(configVersion)
    .set({ version: sql`${configVersion.version} + 1` })
    .where(eq(configVersion.id, 1))
    .run();
}
