import type { DatabaseSync } from 'node:sqlite';
import { eq } from 'drizzle-orm';
import { inventoryDeviceSightings, networkSourcePeriods, syncDatabase } from '@homora/db';

/**
 * Called before a record's sightings are deleted, which takes its network events along. The next
 * reading of those sources starts over, so a client still connected is not announced as new.
 */
export function restartComparisonFor(db: DatabaseSync, assetId: number) {
  const store = syncDatabase(db);
  const held = store
    .selectDistinct({ connectionId: inventoryDeviceSightings.connectionId })
    .from(inventoryDeviceSightings)
    .where(eq(inventoryDeviceSightings.assetId, assetId))
    .all();
  for (const { connectionId } of held)
    store
      .update(networkSourcePeriods)
      .set({ closed: true })
      .where(eq(networkSourcePeriods.connectionId, connectionId))
      .run();
}
