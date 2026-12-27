/** Places inside places. Moving or removing one never loses what is in it. */
import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { eq } from 'drizzle-orm';
import type { InventoryLocation, LocationInput, LocationRemoval } from '@homora/contracts';
import { inventoryAssets, inventoryLocations, inventoryRacks, syncDatabase } from '@homora/db';
import { INVENTORY_LIMITS } from '@homora/shared';
import { atomically } from '../../../core/atomically.js';
import { InventoryError } from '../errors.js';
import { locationSubtree } from '../location-tree.js';
import {
  keepPlanRoomName,
  locationRow,
  newUid,
  planRoomsOfLocation,
  requireRoom,
  requireVersion,
} from '../lookups.js';

const places = inventoryLocations;
type Row = typeof places.$inferSelect;

const allRows = (db: DatabaseSync) => syncDatabase(db).select().from(places).all();

/** The names from the outermost place down to this one. */
export function locationPaths(db: DatabaseSync) {
  const rows = new Map(allRows(db).map((row) => [row.id, row]));
  return (id: number | null) => {
    const names: string[] = [];
    let current = id === null ? undefined : rows.get(id);
    for (let depth = 0; current && depth < INVENTORY_LIMITS.locationDepth; depth++) {
      names.unshift(current.name);
      current = current.parentId === null ? undefined : rows.get(current.parentId);
    }
    return names;
  };
}

/** How many rows point at each location. */
function tally(rows: readonly { id: number | null }[]) {
  const counts = new Map<number, number>();
  for (const { id } of rows) if (id !== null) counts.set(id, (counts.get(id) ?? 0) + 1);
  return counts;
}

export function listLocations(db: DatabaseSync): InventoryLocation[] {
  const rows = allRows(db);
  const byId = new Map(rows.map((row) => [row.id, row]));
  const path = locationPaths(db);
  const store = syncDatabase(db);
  const assets = tally(
    store.select({ id: inventoryAssets.locationId }).from(inventoryAssets).all(),
  );
  const racks = tally(store.select({ id: inventoryRacks.locationId }).from(inventoryRacks).all());
  return rows
    .map((row) => ({
      uid: row.uid,
      name: row.name,
      parentUid: row.parentId === null ? null : byId.get(row.parentId)!.uid,
      note: row.note,
      path: path(row.id),
      assetCount: assets.get(row.id) ?? 0,
      rackCount: racks.get(row.id) ?? 0,
      version: row.version,
    }))
    .sort((a, b) => a.path.join('\u0000').localeCompare(b.path.join('\u0000')));
}

const view = (db: DatabaseSync, uid: string) => listLocations(db).find((item) => item.uid === uid)!;

/** How many levels a place and its contents span. */
function depthBelow(rows: readonly Row[], id: number): number {
  const children = rows.filter((row) => row.parentId === id);
  return 1 + Math.max(0, ...children.map((child) => depthBelow(rows, child.id)));
}

function parentFor(db: DatabaseSync, input: LocationInput, own?: Row) {
  if (input.parentUid === null) return null;
  const parent = locationRow(db, input.parentUid);
  if (own && locationSubtree(db, own.id).has(parent.id))
    throw new InventoryError('inventory-location-cycle');
  const levels = locationPaths(db)(parent.id).length;
  const moving = own ? depthBelow(allRows(db), own.id) : 1;
  if (levels + moving > INVENTORY_LIMITS.locationDepth) throw new InventoryError('inventory-limit');
  return parent.id;
}

export function createLocation(
  db: DatabaseSync,
  input: LocationInput,
  options: { uid?: string; now?: number } = {},
) {
  return atomically(db, () => {
    requireRoom(db, places, INVENTORY_LIMITS.locations);
    const uid = options.uid ?? newUid();
    const now = options.now ?? Date.now();
    syncDatabase(db)
      .insert(places)
      .values({
        uid,
        name: input.name,
        note: input.note,
        parentId: parentFor(db, input),
        createdAt: now,
        updatedAt: now,
      })
      .run();
    return view(db, uid);
  });
}

export function updateLocation(
  db: DatabaseSync,
  uid: string,
  input: LocationInput & { version: number },
) {
  return atomically(db, () => {
    const row = locationRow(db, uid);
    requireVersion(row.version, input.version);
    syncDatabase(db)
      .update(places)
      .set({
        name: input.name,
        note: input.note,
        parentId: parentFor(db, input, row),
        version: row.version + 1,
        updatedAt: Date.now(),
      })
      .where(eq(places.id, row.id))
      .run();
    return view(db, uid);
  });
}

const names = (rows: readonly { name: string }[]) => rows.map((item) => item.name);

export function locationRemoval(db: DatabaseSync, uid: string): LocationRemoval {
  const row = locationRow(db, uid);
  const store = syncDatabase(db);
  const facts = {
    places: names(store.select().from(places).where(eq(places.parentId, row.id)).all()),
    assets: names(
      store.select().from(inventoryAssets).where(eq(inventoryAssets.locationId, row.id)).all(),
    ),
    racks: names(
      store.select().from(inventoryRacks).where(eq(inventoryRacks.locationId, row.id)).all(),
    ),
    parent: row.parentId === null ? null : (locationPaths(db)(row.parentId).at(-1) ?? null),
    planRooms: planRoomsOfLocation(db, row.id),
  };
  const fingerprint = createHash('sha256')
    .update(JSON.stringify([row.version, facts]))
    .digest('hex');
  return { ...facts, fingerprint };
}

/** What was inside moves up one level. */
export function removeLocation(db: DatabaseSync, uid: string, fingerprint: string) {
  atomically(db, () => {
    if (locationRemoval(db, uid).fingerprint !== fingerprint)
      throw new InventoryError('inventory-confirmation');
    const row = locationRow(db, uid);
    const store = syncDatabase(db);
    store.update(places).set({ parentId: row.parentId }).where(eq(places.parentId, row.id)).run();
    store
      .update(inventoryAssets)
      .set({ locationId: row.parentId })
      .where(eq(inventoryAssets.locationId, row.id))
      .run();
    store
      .update(inventoryRacks)
      .set({ locationId: row.parentId })
      .where(eq(inventoryRacks.locationId, row.id))
      .run();
    // Rooms of the floor plan lose the link rather than move to the parent.
    keepPlanRoomName(db, row);
    store.delete(places).where(eq(places.id, row.id)).run();
  });
}
