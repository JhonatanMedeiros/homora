import type { DatabaseSync } from 'node:sqlite';
import { inventoryLocations, syncDatabase } from '@homora/db';

/** A location and everything inside it. */
export function locationSubtree(db: DatabaseSync, rootId: number): Set<number> {
  const rows = syncDatabase(db)
    .select({ id: inventoryLocations.id, parentId: inventoryLocations.parentId })
    .from(inventoryLocations)
    .all();
  const found = new Set([rootId]);
  for (let added = true; added;) {
    added = false;
    for (const row of rows)
      if (row.parentId !== null && found.has(row.parentId) && !found.has(row.id)) {
        found.add(row.id);
        added = true;
      }
  }
  return found;
}
