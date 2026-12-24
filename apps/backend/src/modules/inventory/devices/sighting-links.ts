/** A person's judgement of which record one item of a source is, and taking it back. */
import type { DatabaseSync } from 'node:sqlite';
import { and, eq, isNull } from 'drizzle-orm';
import { inventoryDeviceSightings, inventoryDeviceSources, syncDatabase } from '@homora/db';
import { atomically } from '../../../core/atomically.js';
import { InventoryError } from '../errors.js';
import { assetRow } from '../lookups.js';
import { deviceProfile } from './device-writes.js';

const sightings = inventoryDeviceSightings;
const sources = inventoryDeviceSources;

function openRow(db: DatabaseSync, id: number) {
  const row = syncDatabase(db)
    .select()
    .from(sightings)
    .where(and(eq(sightings.id, id), isNull(sightings.endedAt)))
    .get();
  if (!row) throw new InventoryError('inventory-not-found');
  return row;
}

function device(db: DatabaseSync, uid: string) {
  const row = assetRow(db, uid);
  if (row.archivedAt !== null || !deviceProfile(db, row.id))
    throw new InventoryError('inventory-not-found');
  return row;
}

/** A person says this item of a source is that device. */
export function linkSighting(db: DatabaseSync, uid: string, id: number) {
  atomically(db, () => {
    const asset = device(db, uid);
    const row = openRow(db, id);
    const policy = syncDatabase(db)
      .select()
      .from(sources)
      .where(eq(sources.connectionId, row.connectionId))
      .get();
    if (row.assetId !== null || !policy?.individual || policy.generation !== row.generation)
      throw new InventoryError('inventory-conflict');
    syncDatabase(db)
      .update(sightings)
      .set({ assetId: asset.id, unlinkedAt: null })
      .where(eq(sightings.id, id))
      .run();
  });
}

/** Ends the interval the item belonged to the device; it waits, unlinked, to be judged again. */
export function unlinkSighting(db: DatabaseSync, uid: string, id: number, now = Date.now()) {
  atomically(db, () => {
    const asset = device(db, uid);
    const row = openRow(db, id);
    if (row.assetId !== asset.id) throw new InventoryError('inventory-not-found');
    const store = syncDatabase(db);
    store.update(sightings).set({ endedAt: now }).where(eq(sightings.id, id)).run();
    const { id: _, assetId: __, endedAt: ___, ...rest } = row;
    store
      .insert(sightings)
      .values({ ...rest, firstSeenAt: row.lastSeenAt, unlinkedAt: now })
      .run();
  });
}
