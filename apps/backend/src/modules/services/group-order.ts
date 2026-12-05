import type { DatabaseSync } from 'node:sqlite';
import { asc, eq } from 'drizzle-orm';
import { serviceGroups, syncDatabase } from '@homora/db';

/** Call within the transaction that removed the group. */
export function renumberGroups(sqlite: DatabaseSync) {
  const db = syncDatabase(sqlite);
  db.select({ id: serviceGroups.id })
    .from(serviceGroups)
    .orderBy(asc(serviceGroups.position), asc(serviceGroups.id))
    .all()
    .forEach((group, position) =>
      db.update(serviceGroups).set({ position }).where(eq(serviceGroups.id, group.id)).run(),
    );
}
