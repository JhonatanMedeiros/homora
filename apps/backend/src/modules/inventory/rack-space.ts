import type { DatabaseSync } from 'node:sqlite';
import { and, eq, isNull } from 'drizzle-orm';
import { inventoryPlacements, inventoryRacks, syncDatabase } from '@homora/db';

/** Whether units `startU .. startU + heightU - 1` exist in the rack and nothing else holds them. */
export function rackRange(
  db: DatabaseSync,
  rackId: number,
  { startU, heightU }: { startU: number; heightU: number },
  assetId: number,
): 'free' | 'bounds' | 'overlap' {
  const store = syncDatabase(db);
  const rack = store.select().from(inventoryRacks).where(eq(inventoryRacks.id, rackId)).get();
  if (!rack || startU < 1 || startU + heightU - 1 > rack.heightU) return 'bounds';
  const taken = store
    .select()
    .from(inventoryPlacements)
    .where(and(eq(inventoryPlacements.rackId, rackId), isNull(inventoryPlacements.releasedAt)))
    .all()
    .some(
      (other) =>
        other.assetId !== assetId &&
        startU < other.startU + other.heightU &&
        other.startU < startU + heightU,
    );
  return taken ? 'overlap' : 'free';
}
