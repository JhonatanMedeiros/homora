/**
 * The floor plan of the house and what is shown beside it. Signed-in web interface only: the plan
 * says how a home is laid out, so no agent, device, public or notification route reads it.
 */
import { z } from 'zod';
import {
  DEVICE_BANDS,
  DEVICE_TYPES,
  HOUSE_LIMITS,
  overlappingRooms,
  wallKey,
  WALL_MATERIALS,
} from '@homora/shared';
import { inventoryUid, requiredName } from './inventory-common.js';
import { defineRoute } from './route.js';

const { side, minRoom, step, accessPointStep } = HOUSE_LIMITS;
const elementId = z.string().regex(/^[A-Za-z0-9_-]{1,32}$/u);
const offset = z
  .number()
  .min(0)
  .max(side - minRoom)
  .multipleOf(step);
const size = z.number().min(minRoom).max(side).multipleOf(step);
const point = z.number().min(0).max(side).multipleOf(accessPointStep);

export const houseRoomSchema = z
  .strictObject({
    id: elementId,
    /** Null when the room has no location, or the one it had was removed. */
    locationUid: inventoryUid.nullable(),
    /** The location's name; the last one it had when it is gone. */
    name: requiredName,
    x: offset,
    y: offset,
    width: size,
    height: size,
  })
  .refine((room) => room.x + room.width <= side && room.y + room.height <= side, 'outside');
export type HouseRoom = z.output<typeof houseRoomSchema>;

export const houseWallSchema = z.strictObject({
  a: elementId,
  b: elementId,
  material: z.enum(WALL_MATERIALS),
});

export const houseAccessPointSchema = z.strictObject({
  assetUid: inventoryUid,
  x: point,
  y: point,
});
export type HouseAccessPoint = z.output<typeof houseAccessPointSchema>;

const distinct = (values: readonly string[]) => new Set(values).size === values.length;

export const houseFloorSchema = z
  .strictObject({
    uid: inventoryUid,
    name: requiredName,
    rooms: z.array(houseRoomSchema).max(HOUSE_LIMITS.rooms),
    walls: z.array(houseWallSchema).max(HOUSE_LIMITS.walls),
    accessPoints: z.array(houseAccessPointSchema).max(HOUSE_LIMITS.accessPoints),
  })
  .superRefine((floor, context) => {
    const rooms = new Set(floor.rooms.map((room) => room.id));
    const refuse = (message: string, path: string) =>
      context.addIssue({ code: 'custom', message, path: [path] });
    if (rooms.size !== floor.rooms.length) refuse('repeated room', 'rooms');
    if (overlappingRooms(floor.rooms).length > 0) refuse('rooms overlap', 'rooms');
    if (
      floor.walls.some((wall) => wall.a === wall.b || !rooms.has(wall.a) || !rooms.has(wall.b)) ||
      !distinct(floor.walls.map((wall) => wallKey(wall.a, wall.b)))
    )
      refuse('wall', 'walls');
  });
export type HouseFloor = z.output<typeof houseFloorSchema>;

/** Floors have their own ids, and a record stands on one of them at most. */
export const houseFloorsSchema = z
  .array(houseFloorSchema)
  .max(HOUSE_LIMITS.floors)
  .refine((floors) => distinct(floors.map((floor) => floor.uid)), 'repeated floor')
  .refine(
    (floors) =>
      distinct(floors.flatMap((floor) => floor.accessPoints.map((item) => item.assetUid))),
    'access point twice',
  );

/** Zero before the first save. */
const houseVersion = z.number().int().safe().nonnegative();

export const houseSchema = z.object({ version: houseVersion, floors: houseFloorsSchema });
export type House = z.output<typeof houseSchema>;

/** Why an access point covers nothing now; `null` when it is counted. */
export const HOUSE_UNAVAILABLE = ['archived', 'retired', 'repair', 'offline'] as const;

export const houseContextSchema = z.object({
  /** The equipment an access point can name, and what each is now. */
  equipment: z.array(
    z.object({
      uid: z.string(),
      name: z.string(),
      icon: z.string(),
      deviceType: z.enum(DEVICE_TYPES).nullable(),
      unavailable: z.enum(HOUSE_UNAVAILABLE).nullable(),
    }),
  ),
  /**
   * Signal a controller reported in its last reading for a wireless client whose record is at a
   * location. A measurement of that client, shown beside the estimate and never mixed into it.
   */
  measured: z.array(
    z.object({
      locationUid: z.string(),
      deviceUid: z.string(),
      name: z.string(),
      signalDbm: z.number(),
      band: z.enum(DEVICE_BANDS).nullable(),
      observedAt: z.number(),
    }),
  ),
});
export type HouseContext = z.output<typeof houseContextSchema>;

export const inventoryHouseRoutes = {
  get: defineRoute({
    method: 'GET',
    path: '/api/inventory/house',
    access: 'session',
    response: houseSchema,
  }),
  context: defineRoute({
    method: 'GET',
    path: '/api/inventory/house/context',
    access: 'session',
    response: houseContextSchema,
  }),
  save: defineRoute({
    method: 'PUT',
    path: '/api/inventory/house',
    access: 'session',
    body: z.strictObject({
      version: houseVersion,
      floors: houseFloorsSchema,
    }),
    response: houseSchema,
    errors: ['inventory-conflict'],
  }),
};
