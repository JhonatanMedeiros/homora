/**
 * Unlinking the intervals of source readings. It lives apart from the views, like the topology
 * intervals, so that whatever takes a record out of use can unlink them without importing them.
 */
import type { DatabaseSync } from 'node:sqlite';
import { and, count, eq, isNull } from 'drizzle-orm';
import { inventoryDeviceSightings, syncDatabase } from '@homora/db';
import { atomically } from '../../core/atomically.js';

const sightings = inventoryDeviceSightings;
const openOf = (assetId: number) => and(eq(sightings.assetId, assetId), isNull(sightings.endedAt));

/** Ends the interval the item belonged to a record; it waits, unlinked, to be judged again. */
export function unlinkRow(db: DatabaseSync, row: typeof sightings.$inferSelect, now: number) {
  atomically(db, () => {
    const store = syncDatabase(db);
    store.update(sightings).set({ endedAt: now }).where(eq(sightings.id, row.id)).run();
    const { id: _, assetId: __, endedAt: ___, ...rest } = row;
    store
      .insert(sightings)
      .values({ ...rest, firstSeenAt: row.lastSeenAt, unlinkedAt: now })
      .run();
  });
}

/**
 * For a record going out of use: left linked, what its sources keep reading would be stored with no
 * screen to reach it from.
 */
export function unlinkRecordSightings(db: DatabaseSync, assetId: number, now = Date.now()) {
  atomically(db, () => {
    const open = syncDatabase(db).select().from(sightings).where(openOf(assetId)).all();
    for (const row of open) unlinkRow(db, row, now);
  });
}

export function countRecordSightings(db: DatabaseSync, assetId: number) {
  return (
    syncDatabase(db).select({ n: count() }).from(sightings).where(openOf(assetId)).get()?.n ?? 0
  );
}
