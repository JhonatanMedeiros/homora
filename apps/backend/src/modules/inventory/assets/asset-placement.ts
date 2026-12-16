import type { DatabaseSync } from 'node:sqlite';
import { and, eq, isNull } from 'drizzle-orm';
import { inventoryPlacements, syncDatabase } from '@homora/db';
import { atomically } from '../../../core/atomically.js';
import { InventoryError } from '../errors.js';
import { rackRange } from '../rack-space.js';
import { assetRow, bumpAsset, rackRow, requireVersion } from '../lookups.js';
import { getAsset } from './asset-queries.js';

const places = inventoryPlacements;

const activePlacement = (assetId: number) =>
  and(eq(places.assetId, assetId), isNull(places.releasedAt));

/** Puts equipment in a rack, or moves it; the units it held are free as soon as it leaves them. */
export function placeAsset(
  db: DatabaseSync,
  uid: string,
  input: { version: number; rackUid: string; startU: number; heightU: number },
) {
  return atomically(db, () => {
    const store = syncDatabase(db);
    const row = assetRow(db, uid);
    requireVersion(row.version, input.version);
    if (row.archivedAt !== null) throw new InventoryError('inventory-archived');
    if (row.kind !== 'equipment' || row.lifecycle === 'retired')
      throw new InventoryError('inventory-invalid-target');
    const rack = rackRow(db, input.rackUid);
    const space = rackRange(db, rack.id, input, row.id);
    if (space !== 'free') throw new InventoryError(`inventory-rack-${space}`);
    const spot = { rackId: rack.id, startU: input.startU, heightU: input.heightU };
    const held = store.select().from(places).where(activePlacement(row.id)).get();
    if (held) store.update(places).set(spot).where(eq(places.id, held.id)).run();
    else
      store
        .insert(places)
        .values({ ...spot, assetId: row.id })
        .run();
    bumpAsset(db, row);
    return getAsset(db, uid);
  });
}

export function unplaceAsset(db: DatabaseSync, uid: string, version: number) {
  return atomically(db, () => {
    const row = assetRow(db, uid);
    requireVersion(row.version, version);
    syncDatabase(db).delete(places).where(activePlacement(row.id)).run();
    bumpAsset(db, row);
    return getAsset(db, uid);
  });
}
