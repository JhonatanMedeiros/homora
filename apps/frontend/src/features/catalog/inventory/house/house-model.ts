/** Changes to the floors of a plan being edited. Nothing here talks to a server. */
import type { HouseFloor, HouseRoom } from '@homora/contracts';
import {
  fitPoint,
  fitRoom,
  freeSpot,
  HOUSE_LIMITS,
  overlappingRooms,
  roomsOverlap,
  sharedWalls,
  wallKey,
  type WallMaterial,
} from '@homora/shared';
import { t } from '@/i18n';
import { newId } from '@/lib/ids';
import type { Offset } from './use-plan-drag';

/** The same array when nothing changed, so that it is no step to undo. */
export type Change = (floors: HouseFloor[]) => HouseFloor[];

const onFloor =
  (uid: string, change: (floor: HouseFloor) => HouseFloor): Change =>
  (floors) => {
    let changed = false;
    const next = floors.map((floor) => {
      if (floor.uid !== uid) return floor;
      const after = change(floor);
      changed = after !== floor;
      return after;
    });
    return changed ? next : floors;
  };

export const emptyFloor = (uid: string, name: string): HouseFloor => ({
  uid,
  name,
  rooms: [],
  walls: [],
  accessPoints: [],
});

export const addFloor =
  (floor: HouseFloor): Change =>
  (floors) =>
    floors.length < HOUSE_LIMITS.floors ? [...floors, floor] : floors;

export const renameFloor = (uid: string, name: string) =>
  onFloor(uid, (floor) => (floor.name === name ? floor : { ...floor, name }));

export const moveFloor =
  (uid: string, by: number): Change =>
  (floors) => {
    const from = floors.findIndex((floor) => floor.uid === uid);
    const to = from + by;
    if (from < 0 || to < 0 || to >= floors.length) return floors;
    const next = [...floors];
    next.splice(to, 0, ...next.splice(from, 1));
    return next;
  };

export const removeFloor =
  (uid: string): Change =>
  (floors) =>
    floors.filter((floor) => floor.uid !== uid);

export const NEW_ROOM_SIZE = 3;

/** Where a new room goes: at the point asked for when it is free there, else the first free spot. */
export function spotForRoom(floor: HouseFloor, at?: { x: number; y: number }) {
  if (floor.rooms.length >= HOUSE_LIMITS.rooms) return null;
  if (at) {
    const asked = fitRoom({ ...at, width: NEW_ROOM_SIZE, height: NEW_ROOM_SIZE });
    if (!floor.rooms.some((room) => roomsOverlap(room, asked))) return asked;
  }
  return freeSpot(floor.rooms, NEW_ROOM_SIZE, NEW_ROOM_SIZE);
}

export const addRoom = (floorUid: string, room: HouseRoom) =>
  onFloor(floorUid, (floor) =>
    floor.rooms.length < HOUSE_LIMITS.rooms ? { ...floor, rooms: [...floor.rooms, room] } : floor,
  );

export const patchRoom = (floorUid: string, id: string, patch: Partial<HouseRoom>) =>
  onFloor(floorUid, (floor) => {
    const held = floor.rooms.find((room) => room.id === id);
    if (!held) return floor;
    const next = fitRoom({ ...held, ...patch });
    const same = (Object.keys(next) as (keyof HouseRoom)[]).every((key) => next[key] === held[key]);
    return same
      ? floor
      : { ...floor, rooms: floor.rooms.map((room) => (room === held ? next : room)) };
  });

export const moveRoom = (floorUid: string, id: string, dx: number, dy: number): Change => {
  return (floors) => {
    const room = floors
      .find((floor) => floor.uid === floorUid)
      ?.rooms.find((item) => item.id === id);
    return room ? patchRoom(floorUid, id, { x: room.x + dx, y: room.y + dy })(floors) : floors;
  };
};

/** Grows from the top left corner, which stays where it is. */
export const resizeRoom = (floorUid: string, id: string, dx: number, dy: number): Change => {
  return (floors) => {
    const room = floors
      .find((floor) => floor.uid === floorUid)
      ?.rooms.find((item) => item.id === id);
    if (!room) return floors;
    const limit = HOUSE_LIMITS.side;
    return patchRoom(floorUid, id, {
      width: Math.min(room.width + dx, limit - room.x),
      height: Math.min(room.height + dy, limit - room.y),
    })(floors);
  };
};

export const removeRoom = (floorUid: string, id: string) =>
  onFloor(floorUid, (floor) => ({
    ...floor,
    rooms: floor.rooms.filter((room) => room.id !== id),
    walls: floor.walls.filter((wall) => wall.a !== id && wall.b !== id),
  }));

export const setWall = (floorUid: string, a: string, b: string, material: WallMaterial) =>
  onFloor(floorUid, (floor) => {
    const key = wallKey(a, b);
    const held = floor.walls.find((wall) => wallKey(wall.a, wall.b) === key);
    if ((held?.material ?? 'masonry') === material) return floor;
    const others = floor.walls.filter((wall) => wall !== held);
    return {
      ...floor,
      walls: material === 'masonry' ? others : [...others, { a, b, material }],
    };
  });

export const placeAccessPoint = (
  floorUid: string,
  assetUid: string,
  at: { x: number; y: number },
) =>
  onFloor(floorUid, (floor) =>
    floor.accessPoints.length >= HOUSE_LIMITS.accessPoints
      ? floor
      : {
          ...floor,
          accessPoints: [...floor.accessPoints, fitPoint({ assetUid, x: at.x, y: at.y })],
        },
  );

export const moveAccessPoint = (floorUid: string, assetUid: string, to: { x: number; y: number }) =>
  onFloor(floorUid, (floor) => {
    const held = floor.accessPoints.find((point) => point.assetUid === assetUid);
    const next = held && fitPoint({ ...held, ...to });
    if (!next || (next.x === held.x && next.y === held.y)) return floor;
    return {
      ...floor,
      accessPoints: floor.accessPoints.map((point) => (point === held ? next : point)),
    };
  });

export const removeAccessPoint = (floorUid: string, assetUid: string) =>
  onFloor(floorUid, (floor) => ({
    ...floor,
    accessPoints: floor.accessPoints.filter((point) => point.assetUid !== assetUid),
  }));

/** The first pair of rooms on top of each other, which keeps the plan from being saved. */
export function firstOverlap(floors: readonly HouseFloor[]) {
  for (const floor of floors) {
    const [pair] = overlappingRooms(floor.rooms);
    if (pair) {
      const name = (id: string) => floor.rooms.find((room) => room.id === id)!.name;
      return { floor: floor.name, a: name(pair[0]), b: name(pair[1]) };
    }
  }
  return null;
}

/** What is sent: a material said of rooms that no longer touch is left behind. */
export const planToSave = (floors: readonly HouseFloor[]): HouseFloor[] =>
  floors.map((floor) => {
    const touching = new Set(sharedWalls(floor.rooms).map((wall) => wallKey(wall.a, wall.b)));
    return { ...floor, walls: floor.walls.filter((wall) => touching.has(wallKey(wall.a, wall.b))) };
  });

/** "Room 2" when there is no "Room 2" yet, else the next number that is free. */
export function freeName(taken: readonly string[], numbered: (number: number) => string) {
  let number = taken.length + 1;
  while (taken.includes(numbered(number))) number++;
  return numbered(number);
}

export const newRoom = (floor: HouseFloor, spot: NonNullable<ReturnType<typeof spotForRoom>>) => ({
  id: newId(),
  locationUid: null,
  name: freeName(
    floor.rooms.map((room) => room.name),
    (number) => t('house.room.numbered', { number }),
  ),
  ...spot,
});

/** What a drag on a floor changes, in metres from where it started. */
export const dragChange = (floor: HouseFloor, { type, id, dx, dy }: Offset): Change => {
  if (type === 'room') return moveRoom(floor.uid, id, dx, dy);
  if (type === 'size') return resizeRoom(floor.uid, id, dx, dy);
  const point = floor.accessPoints.find((item) => item.assetUid === id)!;
  return moveAccessPoint(floor.uid, id, { x: point.x + dx, y: point.y + dy });
};
