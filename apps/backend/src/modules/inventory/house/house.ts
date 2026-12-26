/**
 * The floor plan: one document, replaced whole on save and only at the version it was read at.
 * Nothing in the inventory changes with it.
 */
import type { DatabaseSync } from 'node:sqlite';
import { asc, eq, isNull } from 'drizzle-orm';
import type { House, HouseFloor } from '@homora/contracts';
import {
  inventoryAssets,
  inventoryHouse,
  inventoryHouseAccessPoints,
  inventoryHouseFloors,
  inventoryHouseRooms,
  inventoryHouseWalls,
  inventoryLocations,
  syncDatabase,
} from '@homora/db';
import { atomically } from '../../../core/atomically.js';
import { InventoryError } from '../errors.js';
import { requireVersion } from '../lookups.js';

const floors = inventoryHouseFloors;
const rooms = inventoryHouseRooms;
const walls = inventoryHouseWalls;
const points = inventoryHouseAccessPoints;

export const houseVersion = (db: DatabaseSync) =>
  syncDatabase(db).select().from(inventoryHouse).get()?.version ?? 0;

export function readFloors(db: DatabaseSync): HouseFloor[] {
  const store = syncDatabase(db);
  const heldRooms = store
    .select({
      room: rooms,
      locationUid: inventoryLocations.uid,
      locationName: inventoryLocations.name,
    })
    .from(rooms)
    .leftJoin(inventoryLocations, eq(inventoryLocations.id, rooms.locationId))
    .orderBy(asc(rooms.position))
    .all();
  const heldWalls = store.select().from(walls).all();
  const heldPoints = store
    .select({ floorId: points.floorId, uid: inventoryAssets.uid, x: points.x, y: points.y })
    .from(points)
    .innerJoin(inventoryAssets, eq(inventoryAssets.id, points.assetId))
    .orderBy(asc(points.assetId))
    .all();
  return store
    .select()
    .from(floors)
    .orderBy(asc(floors.position))
    .all()
    .map((floor) => ({
      uid: floor.uid,
      name: floor.name,
      rooms: heldRooms
        .filter(({ room }) => room.floorId === floor.id)
        .map(({ room, locationUid, locationName }) => ({
          id: room.roomId,
          locationUid,
          name: locationName ?? room.name,
          x: room.x,
          y: room.y,
          width: room.width,
          height: room.height,
        })),
      walls: heldWalls
        .filter((wall) => wall.floorId === floor.id)
        .map((wall) => ({ a: wall.roomA, b: wall.roomB, material: wall.material })),
      accessPoints: heldPoints
        .filter((point) => point.floorId === floor.id)
        .map((point) => ({ assetUid: point.uid, x: point.x, y: point.y })),
    }));
}

export const readHouse = (db: DatabaseSync): House => ({
  version: houseVersion(db),
  floors: readFloors(db),
});

const locationsByUid = (db: DatabaseSync) =>
  new Map(
    syncDatabase(db)
      .select({
        id: inventoryLocations.id,
        uid: inventoryLocations.uid,
        name: inventoryLocations.name,
      })
      .from(inventoryLocations)
      .all()
      .map((row) => [row.uid, row]),
  );

/** Every record by its uid, with what says whether it can be an access point. */
export const recordsByUid = (db: DatabaseSync) =>
  new Map(
    syncDatabase(db)
      .select({
        id: inventoryAssets.id,
        uid: inventoryAssets.uid,
        kind: inventoryAssets.kind,
        name: inventoryAssets.name,
      })
      .from(inventoryAssets)
      .all()
      .map((row) => [row.uid, row]),
  );

const roomKey = (floorUid: string, roomId: string) => `${floorUid}/${roomId}`;

/** Rooms without a location: after a removal their name is the one that location had then. */
const unlinkedRoomNames = (db: DatabaseSync) =>
  new Map(
    syncDatabase(db)
      .select({ floor: floors.uid, room: rooms.roomId, name: rooms.name })
      .from(rooms)
      .innerJoin(floors, eq(floors.id, rooms.floorId))
      .where(isNull(rooms.locationId))
      .all()
      .map((row) => [roomKey(row.floor, row.room), row.name]),
  );

type Known = {
  locations: ReturnType<typeof locationsByUid>;
  records: ReturnType<typeof recordsByUid>;
  unlinked: ReturnType<typeof unlinkedRoomNames>;
};

/**
 * A location or record removed since the plan was opened is no reason to refuse it: the room is
 * left without the location, under the name kept at removal (an older copy may hold an earlier
 * one), and the access point leaves the plan. A record that is not equipment is refused.
 */
function writeFloor(db: DatabaseSync, floor: HouseFloor, position: number, known: Known) {
  const store = syncDatabase(db);
  const { id } = store
    .insert(floors)
    .values({ uid: floor.uid, name: floor.name, position })
    .returning({ id: floors.id })
    .get();
  for (const [index, room] of floor.rooms.entries()) {
    const location = known.locations.get(room.locationUid ?? '');
    const kept = room.locationUid ? known.unlinked.get(roomKey(floor.uid, room.id)) : undefined;
    store
      .insert(rooms)
      .values({
        floorId: id,
        roomId: room.id,
        locationId: location?.id ?? null,
        name: location?.name ?? kept ?? room.name,
        x: room.x,
        y: room.y,
        width: room.width,
        height: room.height,
        position: index,
      })
      .run();
  }
  for (const wall of floor.walls) {
    if (wall.material === 'masonry') continue;
    const [roomA, roomB] = [wall.a, wall.b].sort() as [string, string];
    store.insert(walls).values({ floorId: id, roomA, roomB, material: wall.material }).run();
  }
  for (const point of floor.accessPoints) {
    const record = known.records.get(point.assetUid);
    if (!record) continue;
    if (record.kind !== 'equipment') throw new InventoryError('inventory-invalid');
    store.insert(points).values({ floorId: id, assetId: record.id, x: point.x, y: point.y }).run();
  }
}

/** Writes the floors and moves the version on. The caller holds the transaction. */
export function replaceFloors(db: DatabaseSync, next: readonly HouseFloor[], now = Date.now()) {
  const store = syncDatabase(db);
  const version = houseVersion(db) + 1;
  const known = {
    locations: locationsByUid(db),
    records: recordsByUid(db),
    unlinked: unlinkedRoomNames(db),
  };
  // Rooms, walls and access points go with their floor.
  store.delete(floors).run();
  for (const [position, floor] of next.entries()) writeFloor(db, floor, position, known);
  store
    .insert(inventoryHouse)
    .values({ id: 1, version, updatedAt: now })
    .onConflictDoUpdate({ target: inventoryHouse.id, set: { version, updatedAt: now } })
    .run();
}

export function saveHouse(db: DatabaseSync, input: House) {
  atomically(db, () => {
    requireVersion(houseVersion(db), input.version);
    replaceFloors(db, input.floors);
  });
}
