import { randomBytes } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { count, eq } from 'drizzle-orm';
import type { SQLiteTable } from 'drizzle-orm/sqlite-core';
import {
  inventoryAssets,
  inventoryCategories,
  inventoryHouseAccessPoints,
  inventoryHouseFloors,
  inventoryHouseRooms,
  inventoryLocations,
  inventoryRacks,
  syncDatabase,
} from '@homora/db';
import { InventoryError } from './errors.js';

/** Opaque, unguessable and never derived from anything about the record. */
export const newUid = () => randomBytes(12).toString('base64url');

export function assetRow(db: DatabaseSync, uid: string) {
  const row = syncDatabase(db)
    .select()
    .from(inventoryAssets)
    .where(eq(inventoryAssets.uid, uid))
    .get();
  if (!row) throw new InventoryError('inventory-not-found');
  return row;
}
export type AssetRow = ReturnType<typeof assetRow>;

export function categoryRow(db: DatabaseSync, uid: string) {
  const row = syncDatabase(db)
    .select()
    .from(inventoryCategories)
    .where(eq(inventoryCategories.uid, uid))
    .get();
  if (!row) throw new InventoryError('inventory-not-found');
  return row;
}

export function locationRow(db: DatabaseSync, uid: string) {
  const row = syncDatabase(db)
    .select()
    .from(inventoryLocations)
    .where(eq(inventoryLocations.uid, uid))
    .get();
  if (!row) throw new InventoryError('inventory-not-found');
  return row;
}

/** Keeps a runaway client or import from filling the database. */
export function requireRoom(db: DatabaseSync, table: SQLiteTable, limit: number, adding = 1) {
  const held = syncDatabase(db).select({ n: count() }).from(table).get()?.n ?? 0;
  if (held + adding > limit) throw new InventoryError('inventory-limit');
}

export function requireVersion(current: number, expected: number) {
  if (current !== expected) throw new InventoryError('inventory-conflict');
}

export const assetUidOf = (db: DatabaseSync, id: number | undefined) =>
  syncDatabase(db)
    .select({ uid: inventoryAssets.uid })
    .from(inventoryAssets)
    .where(eq(inventoryAssets.id, id ?? 0))
    .get()?.uid ?? '';

/** A rack by its uid, for the places, placements and transfers that read racks. */
export function rackRow(db: DatabaseSync, uid: string) {
  const row = syncDatabase(db)
    .select()
    .from(inventoryRacks)
    .where(eq(inventoryRacks.uid, uid))
    .get();
  if (!row) throw new InventoryError('inventory-not-found');
  return row;
}

/** Bumps the version of an asset whose placement changed. */
export function bumpAsset(db: DatabaseSync, row: AssetRow) {
  syncDatabase(db)
    .update(inventoryAssets)
    .set({ version: row.version + 1, updatedAt: Date.now() })
    .where(eq(inventoryAssets.id, row.id))
    .run();
}

/** The floor of the house plan a record stands on as an access point, by name. */
export const floorOfRecord = (db: DatabaseSync, assetId: number) =>
  syncDatabase(db)
    .select({ name: inventoryHouseFloors.name })
    .from(inventoryHouseAccessPoints)
    .innerJoin(
      inventoryHouseFloors,
      eq(inventoryHouseFloors.id, inventoryHouseAccessPoints.floorId),
    )
    .where(eq(inventoryHouseAccessPoints.assetId, assetId))
    .get()?.name ?? null;

export const planRoomsOfLocation = (db: DatabaseSync, locationId: number) =>
  syncDatabase(db)
    .select({ n: count() })
    .from(inventoryHouseRooms)
    .where(eq(inventoryHouseRooms.locationId, locationId))
    .get()?.n ?? 0;

/** Before a location goes: its rooms on the house plan keep the name it had last. */
export function keepPlanRoomName(db: DatabaseSync, location: { id: number; name: string }) {
  syncDatabase(db)
    .update(inventoryHouseRooms)
    .set({ name: location.name })
    .where(eq(inventoryHouseRooms.locationId, location.id))
    .run();
}
