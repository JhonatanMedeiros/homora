import { describe, expect, it } from 'vitest';
import {
  fitPoint,
  fitRoom,
  freeSpot,
  HOUSE_LIMITS,
  overlappingRooms,
  sharedWalls,
  wallMaterials,
  wallSegments,
} from './house.js';

const room = (id: string, x: number, y: number, width = 4, height = 3) => ({
  id,
  x,
  y,
  width,
  height,
});

describe('rooms on the plan', () => {
  it('overlap only when they cover the same floor, not when they touch', () => {
    expect(overlappingRooms([room('a', 0, 0), room('b', 4, 0), room('c', 0, 3)])).toEqual([]);
    expect(overlappingRooms([room('a', 0, 0), room('b', 3.5, 2.5)])).toEqual([['a', 'b']]);
    expect(overlappingRooms([room('a', 0, 0), room('b', 1, 1, 1, 1)])).toEqual([['a', 'b']]);
  });

  it('share the stretch where they touch, and nothing at a corner', () => {
    expect(sharedWalls([room('a', 0, 0), room('b', 4, 1)])).toEqual([
      { a: 'a', b: 'b', x1: 4, y1: 1, x2: 4, y2: 3 },
    ]);
    expect(sharedWalls([room('a', 0, 0), room('b', 1, 3)])).toEqual([
      { a: 'a', b: 'b', x1: 1, y1: 3, x2: 4, y2: 3 },
    ]);
    expect(sharedWalls([room('a', 0, 0), room('b', 4, 3)])).toEqual([]);
    expect(sharedWalls([room('a', 0, 0), room('b', 5, 0)])).toEqual([]);
  });

  it('give a wall the material said of the pair, in either order, and masonry otherwise', () => {
    const of = wallMaterials([{ a: 'b', b: 'a', material: 'open' }]);
    expect(of('a', 'b')).toBe('open');
    expect(of('a', 'c')).toBe('masonry');
  });

  it('count a shared wall once and the rest of each outline as masonry', () => {
    const rooms = [room('a', 0, 0), room('b', 4, 1)];
    const segments = wallSegments(rooms, [{ a: 'a', b: 'b', material: 'concrete' }]);
    const length = segments.reduce((sum, s) => sum + Math.abs(s.x2 - s.x1 + s.y2 - s.y1), 0);
    // Two outlines of 14 m, less the 2 m that are the same wall.
    expect(length).toBe(26);
    expect(segments.filter((s) => s.x1 === 4 && s.x2 === 4)).toEqual([
      { x1: 4, y1: 1, x2: 4, y2: 3, material: 'concrete' },
      { x1: 4, y1: 0, x2: 4, y2: 1, material: 'masonry' },
      { x1: 4, y1: 3, x2: 4, y2: 4, material: 'masonry' },
    ]);
  });

  it('are brought onto the grid and inside the plan', () => {
    expect(fitRoom(room('a', -1, 0.3, 0.2, 2.74))).toEqual(room('a', 0, 0.5, 1, 2.5));
    expect(fitRoom(room('a', 39, 39, 80, 3))).toEqual(room('a', 0, 37, 40, 3));
    expect(fitPoint({ x: 1.1, y: 99 })).toEqual({ x: 1, y: HOUSE_LIMITS.side });
  });

  it('go to the first free spot, or none when the plan is full', () => {
    expect(freeSpot([room('a', 0, 0)], 3, 3)).toEqual({ x: 4, y: 0, width: 3, height: 3 });
    expect(freeSpot([room('a', 0, 0, 40, 40)], 1, 1)).toBeNull();
  });
});
