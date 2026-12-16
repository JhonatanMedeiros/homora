import type { Dependency } from '@/features/topology/dependencies';
import type { MapRect } from '@/features/topology/map-layout/map-layout';

export type MapEdge = { serviceId: number; dependsOnId: number; d: string };

type Point = { x: number; y: number };

/** A curve that leaves `from` and reaches `to` horizontally, in the given directions. */
const curve = (from: Point, out: number, to: Point, into: number, bend: number) =>
  `M${from.x} ${from.y} C ${from.x + out * bend} ${from.y}, ${to.x + into * bend} ${to.y}, ${to.x} ${to.y}`;

/** Room left for the arrow head. */
const HEAD = 2;
/** How far the loop between tiles above one another reaches past their right edge. */
const LOOP = 44;

/**
 * The path from a service to the one it needs. Tiles side by side are joined by their facing
 * edges; tiles above one another are joined by a loop on the right, so the line never crosses them.
 */
export function edgePath(from: MapRect, to: MapRect): string {
  const start = { x: from.x + from.w, y: from.y + from.h / 2 };
  const end = { x: to.x, y: to.y + to.h / 2 };
  if (to.x >= start.x)
    return curve(start, 1, { x: end.x - HEAD, y: end.y }, -1, Math.max(40, (to.x - start.x) / 2));
  const right = to.x + to.w;
  if (right <= from.x)
    return curve(
      { x: from.x, y: start.y },
      -1,
      { x: right + HEAD, y: end.y },
      1,
      Math.max(40, (from.x - right) / 2),
    );
  const reach = Math.max(start.x, right) + LOOP;
  return `M${start.x} ${start.y} C ${reach} ${start.y}, ${reach} ${end.y}, ${right + HEAD} ${end.y}`;
}

/** Edges between the services that are on the map. */
export function mapEdges(
  placed: ReadonlyMap<number, MapRect>,
  dependencies: readonly Dependency[],
): MapEdge[] {
  return dependencies.flatMap(({ serviceId, dependsOnId }) => {
    const from = placed.get(serviceId);
    const to = placed.get(dependsOnId);
    return from && to ? [{ serviceId, dependsOnId, d: edgePath(from, to) }] : [];
  });
}
