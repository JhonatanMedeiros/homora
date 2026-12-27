import type { DatabaseSync } from 'node:sqlite';
import { eq, isNull } from 'drizzle-orm';
import { inventoryAssets, inventoryDevices, syncDatabase } from '@homora/db';
import { placementIndex } from './placement-index.js';

/** Every current record, for the controls that pick one. */
export function assetChoices(db: DatabaseSync) {
  const placement = placementIndex(db);
  return syncDatabase(db)
    .select({ row: inventoryAssets, deviceId: inventoryDevices.assetId })
    .from(inventoryAssets)
    .leftJoin(inventoryDevices, eq(inventoryDevices.assetId, inventoryAssets.id))
    .where(isNull(inventoryAssets.archivedAt))
    .orderBy(inventoryAssets.name, inventoryAssets.id)
    .all()
    .map(({ row, deviceId }) => ({
      uid: row.uid,
      name: row.name,
      kind: row.kind,
      installed: placement.isInstalled(row.id),
      device: deviceId !== null,
    }));
}
