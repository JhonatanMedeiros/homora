/**
 * The floor plan of the house. It is one document with one version, replaced whole on save. It
 * copies nothing from the inventory but a room's last location name: rooms name a location and
 * access points name a record.
 */
import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
} from 'drizzle-orm/sqlite-core';
import { inventoryAssets, inventoryLocations } from './inventory-schema.js';

/** One row at most: the version a saved plan must have been read at. Absent before the first save. */
export const inventoryHouse = sqliteTable(
  'inventory_house',
  {
    id: integer('id').primaryKey(),
    version: integer('version').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [check('inventory_house_single', sql`${table.id} = 1`)],
);

export const inventoryHouseFloors = sqliteTable('inventory_house_floors', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  uid: text('uid').notNull().unique(),
  name: text('name').notNull(),
  position: integer('position').notNull(),
});

export const inventoryHouseRooms = sqliteTable(
  'inventory_house_rooms',
  {
    floorId: integer('floor_id')
      .notNull()
      .references(() => inventoryHouseFloors.id, { onDelete: 'cascade' }),
    roomId: text('room_id').notNull(),
    /** Removing the location keeps the room as drawn, under the name it had. */
    locationId: integer('location_id').references(() => inventoryLocations.id, {
      onDelete: 'set null',
    }),
    name: text('name').notNull(),
    /** Metres, on a half-metre grid. */
    x: real('x').notNull(),
    y: real('y').notNull(),
    width: real('width').notNull(),
    height: real('height').notNull(),
    position: integer('position').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.floorId, table.roomId] }),
    index('inventory_house_rooms_location_idx').on(table.locationId),
  ],
);

/** Only walls that are not masonry: that is what two touching rooms have without a row. */
export const inventoryHouseWalls = sqliteTable(
  'inventory_house_walls',
  {
    floorId: integer('floor_id')
      .notNull()
      .references(() => inventoryHouseFloors.id, { onDelete: 'cascade' }),
    roomA: text('room_a').notNull(),
    roomB: text('room_b').notNull(),
    material: text('material', { enum: ['concrete', 'open'] }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.floorId, table.roomA, table.roomB] }),
    check('inventory_house_walls_material', sql`${table.material} IN ('concrete','open')`),
  ],
);

/** The key is the record, so it is on one floor at most. */
export const inventoryHouseAccessPoints = sqliteTable(
  'inventory_house_access_points',
  {
    assetId: integer('asset_id')
      .primaryKey()
      .references(() => inventoryAssets.id, { onDelete: 'cascade' }),
    floorId: integer('floor_id')
      .notNull()
      .references(() => inventoryHouseFloors.id, { onDelete: 'cascade' }),
    x: real('x').notNull(),
    y: real('y').notNull(),
  },
  (table) => [index('inventory_house_access_points_floor_idx').on(table.floorId)],
);
