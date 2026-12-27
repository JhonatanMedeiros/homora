/**
 * The floor plan of a house: rectangles in metres on a half-metre grid, one plan for each floor.
 * Pure geometry, used by the server to validate and by the web to draw.
 */
export const HOUSE_LIMITS = {
  floors: 8,
  /** Each of these is per floor. */
  rooms: 40,
  walls: 200,
  accessPoints: 16,
  /** The width and the depth a plan may span, in metres. */
  side: 40,
  minRoom: 1,
  step: 0.5,
  /** Access points are placed finer than rooms are drawn, so none has to sit on a wall. */
  accessPointStep: 0.25,
} as const;

/** `masonry` is what a wall is until a person says otherwise. */
export const WALL_MATERIALS = ['masonry', 'concrete', 'open'] as const;
export type WallMaterial = (typeof WALL_MATERIALS)[number];

export type HouseRect = { x: number; y: number; width: number; height: number };
export type HouseRoomRect = HouseRect & { id: string };
/** What was said about the wall two rooms share. */
export type HouseWall = { a: string; b: string; material: WallMaterial };
export type SharedWall = { a: string; b: string; x1: number; y1: number; x2: number; y2: number };
export type WallSegment = {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  material: WallMaterial;
};

export const roomsOverlap = (a: HouseRect, b: HouseRect) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** Each pair of rooms that lie on top of each other, which no stored plan has. */
export function overlappingRooms(rooms: readonly HouseRoomRect[]): [string, string][] {
  return rooms.flatMap((room, index) =>
    rooms
      .slice(index + 1)
      .filter((other) => roomsOverlap(room, other))
      .map((other): [string, string] => [room.id, other.id]),
  );
}

/** The same for both orders of a pair of rooms. */
export const wallKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/** Where two rooms touch there is one wall. Rooms that meet only at a corner share none. */
export function sharedWalls(rooms: readonly HouseRoomRect[]): SharedWall[] {
  const found: SharedWall[] = [];
  for (const [index, a] of rooms.entries())
    for (const b of rooms.slice(index + 1)) {
      const top = Math.max(a.y, b.y);
      const bottom = Math.min(a.y + a.height, b.y + b.height);
      const left = Math.max(a.x, b.x);
      const right = Math.min(a.x + a.width, b.x + b.width);
      const x = a.x + a.width === b.x ? b.x : b.x + b.width === a.x ? a.x : null;
      const y = a.y + a.height === b.y ? b.y : b.y + b.height === a.y ? a.y : null;
      const pair = { a: a.id, b: b.id };
      if (x !== null && bottom > top) found.push({ ...pair, x1: x, y1: top, x2: x, y2: bottom });
      else if (y !== null && right > left)
        found.push({ ...pair, x1: left, y1: y, x2: right, y2: y });
    }
  return found;
}

export function wallMaterials(walls: readonly HouseWall[]) {
  const said = new Map(walls.map((wall) => [wallKey(wall.a, wall.b), wall.material]));
  return (a: string, b: string): WallMaterial => said.get(wallKey(a, b)) ?? 'masonry';
}

/** What is left of `from`..`to` after the covered stretches are taken out of it. */
function uncovered(from: number, to: number, covered: [number, number][]): [number, number][] {
  const left: [number, number][] = [];
  let start = from;
  for (const [low, high] of covered.sort((p, q) => p[0] - q[0])) {
    if (low > start) left.push([start, Math.min(low, to)]);
    start = Math.max(start, high);
  }
  if (to > start) left.push([start, to]);
  return left.filter(([low, high]) => high > low);
}

/**
 * Every wall a signal can cross: the shared ones with their material, and the rest of each room's
 * outline, which is taken for masonry.
 */
export function wallSegments(
  rooms: readonly HouseRoomRect[],
  walls: readonly HouseWall[],
): WallSegment[] {
  const materialOf = wallMaterials(walls);
  const shared = sharedWalls(rooms);
  const segments: WallSegment[] = shared.map(({ a, b, ...line }) =>
    Object.assign(line, { material: materialOf(a, b) }),
  );
  for (const room of rooms) {
    const beside = shared.filter((wall) => wall.a === room.id || wall.b === room.id);
    for (const x of [room.x, room.x + room.width]) {
      const covered = beside
        .filter((wall) => wall.x1 === x && wall.x2 === x)
        .map((wall): [number, number] => [wall.y1, wall.y2]);
      for (const [y1, y2] of uncovered(room.y, room.y + room.height, covered))
        segments.push({ x1: x, y1, x2: x, y2, material: 'masonry' });
    }
    for (const y of [room.y, room.y + room.height]) {
      const covered = beside
        .filter((wall) => wall.y1 === y && wall.y2 === y)
        .map((wall): [number, number] => [wall.x1, wall.x2]);
      for (const [x1, x2] of uncovered(room.x, room.x + room.width, covered))
        segments.push({ x1, y1: y, x2, y2: y, material: 'masonry' });
    }
  }
  return segments;
}

export const snapTo = (value: number, step: number) => Math.round(value / step) * step;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** A room brought onto the grid and inside the plan. */
export function fitRoom<T extends HouseRect>(room: T): T {
  const { side, minRoom, step } = HOUSE_LIMITS;
  const width = clamp(snapTo(room.width, step), minRoom, side);
  const height = clamp(snapTo(room.height, step), minRoom, side);
  return {
    ...room,
    width,
    height,
    x: clamp(snapTo(room.x, step), 0, side - width),
    y: clamp(snapTo(room.y, step), 0, side - height),
  };
}

export function fitPoint<T extends { x: number; y: number }>(point: T): T {
  const { side, accessPointStep } = HOUSE_LIMITS;
  return {
    ...point,
    x: clamp(snapTo(point.x, accessPointStep), 0, side),
    y: clamp(snapTo(point.y, accessPointStep), 0, side),
  };
}

/** The first place, row by row, where a room of this size covers no other. */
export function freeSpot(rooms: readonly HouseRect[], width: number, height: number) {
  const { side, step } = HOUSE_LIMITS;
  for (let y = 0; y <= side - height; y += step)
    for (let x = 0; x <= side - width; x += step) {
      const spot = { x, y, width, height };
      if (!rooms.some((room) => roomsOverlap(room, spot))) return spot;
    }
  return null;
}
