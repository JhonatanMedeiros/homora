import type { DatabaseSync } from 'node:sqlite';
import { and, eq, isNull } from 'drizzle-orm';
import type { Rack, RackDetail, RackInput } from '@homora/contracts';
import {
  inventoryAssets,
  inventoryLocations,
  inventoryPlacements,
  inventoryRacks,
  syncDatabase,
} from '@homora/db';
import { INVENTORY_LIMITS } from '@homora/shared';
import { atomically } from '../../../core/atomically.js';
import { getAsset } from '../assets/index.js';
import { InventoryError } from '../errors.js';
import { locationPaths } from './locations.js';
import { assetRow, locationRow, newUid, requireRoom, requireVersion } from '../lookups.js';
import { rackRange } from './rack-space.js';

const racks = inventoryRacks;
const places = inventoryPlacements;

export function rackRow(db: DatabaseSync, uid: string) {
  const row = syncDatabase(db).select().from(racks).where(eq(racks.uid, uid)).get();
  if (!row) throw new InventoryError('inventory-not-found');
  return row;
}

function items(db: DatabaseSync, rackId: number) {
  return syncDatabase(db)
    .select({
      assetUid: inventoryAssets.uid,
      name: inventoryAssets.name,
      manufacturer: inventoryAssets.manufacturer,
      model: inventoryAssets.model,
      lifecycle: inventoryAssets.lifecycle,
      version: inventoryAssets.version,
      startU: places.startU,
      heightU: places.heightU,
    })
    .from(places)
    .innerJoin(inventoryAssets, eq(inventoryAssets.id, places.assetId))
    .where(and(eq(places.rackId, rackId), isNull(places.releasedAt)))
    .orderBy(places.startU)
    .all();
}

/** Runs of adjacent free units, from the bottom up. */
export function freeRanges(heightU: number, taken: readonly { startU: number; heightU: number }[]) {
  const free: { startU: number; heightU: number }[] = [];
  let next = 1;
  for (const item of [...taken].sort((a, b) => a.startU - b.startU)) {
    if (item.startU > next) free.push({ startU: next, heightU: item.startU - next });
    next = Math.max(next, item.startU + item.heightU);
  }
  if (next <= heightU) free.push({ startU: next, heightU: heightU - next + 1 });
  return free;
}

function detail(db: DatabaseSync, row: typeof racks.$inferSelect): RackDetail {
  const held = items(db, row.id);
  const free = freeRanges(row.heightU, held);
  const location =
    row.locationId === null
      ? undefined
      : syncDatabase(db)
          .select()
          .from(inventoryLocations)
          .where(eq(inventoryLocations.id, row.locationId))
          .get();
  return {
    uid: row.uid,
    name: row.name,
    locationUid: location?.uid ?? null,
    location: locationPaths(db)(row.locationId),
    heightU: row.heightU,
    usedU: held.reduce((total, item) => total + item.heightU, 0),
    largestFreeU: Math.max(0, ...free.map((range) => range.heightU)),
    version: row.version,
    items: held,
    free,
  };
}

export const getRack = (db: DatabaseSync, uid: string) => detail(db, rackRow(db, uid));

export function listRacks(db: DatabaseSync): Rack[] {
  return syncDatabase(db)
    .select()
    .from(racks)
    .orderBy(racks.name, racks.id)
    .all()
    .map((row) => {
      const { items: _, free: __, ...summary } = detail(db, row);
      return summary;
    });
}

const columns = (db: DatabaseSync, input: RackInput) => ({
  name: input.name,
  heightU: input.heightU,
  locationId: input.locationUid ? locationRow(db, input.locationUid).id : null,
});

export function createRack(
  db: DatabaseSync,
  input: RackInput,
  options: { uid?: string; now?: number } = {},
) {
  return atomically(db, () => {
    requireRoom(db, racks, INVENTORY_LIMITS.racks);
    const uid = options.uid ?? newUid();
    const now = options.now ?? Date.now();
    syncDatabase(db)
      .insert(racks)
      .values({ ...columns(db, input), uid, createdAt: now, updatedAt: now })
      .run();
    return getRack(db, uid);
  });
}

export function updateRack(db: DatabaseSync, uid: string, input: RackInput & { version: number }) {
  return atomically(db, () => {
    const row = rackRow(db, uid);
    requireVersion(row.version, input.version);
    // A rack cannot shrink below equipment it holds.
    if (items(db, row.id).some((item) => item.startU + item.heightU - 1 > input.heightU))
      throw new InventoryError('inventory-rack-bounds');
    syncDatabase(db)
      .update(racks)
      .set({ ...columns(db, input), version: row.version + 1, updatedAt: Date.now() })
      .where(eq(racks.id, row.id))
      .run();
    return getRack(db, uid);
  });
}

export function removeRack(db: DatabaseSync, uid: string) {
  atomically(db, () => {
    const row = rackRow(db, uid);
    if (items(db, row.id).length > 0) throw new InventoryError('inventory-rack-not-empty');
    syncDatabase(db).delete(racks).where(eq(racks.id, row.id)).run();
  });
}

function bump(db: DatabaseSync, row: ReturnType<typeof assetRow>) {
  syncDatabase(db)
    .update(inventoryAssets)
    .set({ version: row.version + 1, updatedAt: Date.now() })
    .where(eq(inventoryAssets.id, row.id))
    .run();
}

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
    bump(db, row);
    return getAsset(db, uid);
  });
}

export function unplaceAsset(db: DatabaseSync, uid: string, version: number) {
  return atomically(db, () => {
    const row = assetRow(db, uid);
    requireVersion(row.version, version);
    syncDatabase(db).delete(places).where(activePlacement(row.id)).run();
    bump(db, row);
    return getAsset(db, uid);
  });
}
