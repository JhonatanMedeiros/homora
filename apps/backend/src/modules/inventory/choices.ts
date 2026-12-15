import type { DatabaseSync } from 'node:sqlite';
import { isNull } from 'drizzle-orm';
import { inventoryAssets, syncDatabase } from '@homora/db';
import { placementIndex } from './placement-index.js';

/** Every current record, for the controls that pick one. */
export function assetChoices(db: DatabaseSync) {
  const placement = placementIndex(db);
  return syncDatabase(db)
    .select()
    .from(inventoryAssets)
    .where(isNull(inventoryAssets.archivedAt))
    .orderBy(inventoryAssets.name, inventoryAssets.id)
    .all()
    .map((row) => ({
      uid: row.uid,
      name: row.name,
      kind: row.kind,
      installed: placement.isInstalled(row.id),
    }));
}
