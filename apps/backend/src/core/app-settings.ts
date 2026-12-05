import type { DatabaseSync } from 'node:sqlite';
import { eq } from 'drizzle-orm';
import { appSettings, syncDatabase } from '@homora/db';

/** One instance-wide setting, as stored text; undefined until it is first saved. */
export function readSetting(sqlite: DatabaseSync, key: string) {
  return syncDatabase(sqlite)
    .select({ value: appSettings.value })
    .from(appSettings)
    .where(eq(appSettings.key, key))
    .get()?.value;
}

export function writeSetting(sqlite: DatabaseSync, key: string, value: string) {
  syncDatabase(sqlite)
    .insert(appSettings)
    .values({ key, value })
    .onConflictDoUpdate({ target: appSettings.key, set: { value } })
    .run();
}
