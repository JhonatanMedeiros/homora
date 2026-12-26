import type { HouseFloor } from '@homora/contracts';
import { HOUSE_LIMITS } from '@homora/shared';

export type Bounds = { width: number; height: number };

/** The part of the plan on screen, in metres from its top left corner. */
export function planBounds(floor: HouseFloor, margin: number, least: Bounds): Bounds {
  const right = [...floor.rooms.map((room) => room.x + room.width), ...xs(floor)];
  const bottom = [...floor.rooms.map((room) => room.y + room.height), ...ys(floor)];
  const side = (values: number[], minimum: number) =>
    Math.min(HOUSE_LIMITS.side, Math.max(minimum, ...values.map((value) => value + margin)));
  return { width: side(right, least.width), height: side(bottom, least.height) };
}

const xs = (floor: HouseFloor) => floor.accessPoints.map((point) => point.x);
const ys = (floor: HouseFloor) => floor.accessPoints.map((point) => point.y);

export const percent = (value: number, of: number) => `${(value / of) * 100}%`;
