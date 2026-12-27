/**
 * An estimate of Wi-Fi signal from distance and walls. It knows nothing of furniture, people,
 * antennas or neighbouring networks, so it is never a measurement. Parameters and sources are in
 * ADR 0083.
 */
import { wallSegments, type HouseRoomRect, type HouseWall, type WallSegment } from './house.js';

export const HOUSE_BANDS = ['5', '2.4'] as const;
export type HouseBand = (typeof HOUSE_BANDS)[number];

export const HOUSE_SIGNAL_MODEL = {
  /** Transmit power assumed of every access point. */
  txDbm: 15,
  /** TGax residential path loss: this much at 1 m on 2.4 GHz. */
  referenceLossDb: 40.05,
  breakpointM: 5,
  beyondDbPerDecade: 35,
  frequencyGhz: { '2.4': 2.4, '5': 5.2 },
  /** Masonry: 102 mm of red brick (Wilson, 2002). Concrete: 3GPP TR 38.901, 5 + 4f dB. */
  wallLossDb: {
    masonry: { '2.4': 4.4, '5': 14.6 },
    concrete: { '2.4': 14.6, '5': 25.8 },
    open: { '2.4': 0, '5': 0 },
  },
} as const;

/** Points sampled on one floor at most, and the finest distance between two of them in metres. */
const MAX_SAMPLES = 6000;
const FINEST_STEP = 0.25;

export type HousePoint = { x: number; y: number };

export function pathLossDb(metres: number, band: HouseBand) {
  const { referenceLossDb, breakpointM, beyondDbPerDecade, frequencyGhz } = HOUSE_SIGNAL_MODEL;
  const distance = Math.max(1, metres);
  return (
    referenceLossDb +
    20 * Math.log10(frequencyGhz[band] / 2.4) +
    20 * Math.log10(Math.min(distance, breakpointM)) +
    (distance > breakpointM ? beyondDbPerDecade * Math.log10(distance / breakpointM) : 0)
  );
}

/**
 * Whether the straight line between two points goes through a wall. Every wall runs along an axis,
 * and each owns its start and not its end, so a line through a junction counts one of them.
 */
function crosses(from: HousePoint, to: HousePoint, wall: WallSegment) {
  if (wall.x1 === wall.x2) {
    if (from.x < wall.x1 === to.x < wall.x1) return false;
    const y = from.y + ((wall.x1 - from.x) / (to.x - from.x)) * (to.y - from.y);
    return y >= wall.y1 && y < wall.y2;
  }
  if (from.y < wall.y1 === to.y < wall.y1) return false;
  const x = from.x + ((wall.y1 - from.y) / (to.y - from.y)) * (to.x - from.x);
  return x >= wall.x1 && x < wall.x2;
}

/** The strongest of the access points at a point, or null without any. */
export function estimateDbm(
  point: HousePoint,
  accessPoints: readonly HousePoint[],
  segments: readonly WallSegment[],
  band: HouseBand,
): number | null {
  const { txDbm, wallLossDb } = HOUSE_SIGNAL_MODEL;
  let best: number | null = null;
  for (const source of accessPoints) {
    let level = txDbm - pathLossDb(Math.hypot(point.x - source.x, point.y - source.y), band);
    const beat = best ?? -Infinity;
    // Walls only take away, so an access point already weaker than the best one is not followed.
    for (let index = 0; index < segments.length && level > beat; index++)
      if (crosses(source, point, segments[index]!))
        level -= wallLossDb[segments[index]!.material][band];
    if (level > beat) best = level;
  }
  return best;
}

export type RoomEstimate = {
  id: string;
  columns: number;
  rows: number;
  /** Row by row, `columns * rows` values in dBm. */
  values: number[];
  average: number;
};

/** The distance between samples: finer in a small house, coarser so a large one stays quick. */
export function sampleStep(rooms: readonly HouseRoomRect[]) {
  const area = rooms.reduce((total, room) => total + room.width * room.height, 0);
  return Math.max(FINEST_STEP, Math.sqrt(area / MAX_SAMPLES));
}

/** One floor on its own: nothing is carried from one floor to another. Empty without a source. */
export function estimateFloor(
  rooms: readonly HouseRoomRect[],
  walls: readonly HouseWall[],
  accessPoints: readonly HousePoint[],
  band: HouseBand,
): RoomEstimate[] {
  if (accessPoints.length === 0) return [];
  const segments = wallSegments(rooms, walls);
  const step = sampleStep(rooms);
  return rooms.map((room) => {
    const columns = Math.max(1, Math.round(room.width / step));
    const rows = Math.max(1, Math.round(room.height / step));
    const values: number[] = [];
    let total = 0;
    for (let row = 0; row < rows; row++)
      for (let column = 0; column < columns; column++) {
        const point = {
          x: room.x + ((column + 0.5) * room.width) / columns,
          y: room.y + ((row + 0.5) * room.height) / rows,
        };
        const value = estimateDbm(point, accessPoints, segments, band)!;
        values.push(value);
        total += value;
      }
    return { id: room.id, columns, rows, values, average: total / values.length };
  });
}
