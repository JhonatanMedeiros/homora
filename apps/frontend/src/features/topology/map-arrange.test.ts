import { expect, it } from 'vitest';
import type { Service } from '@homora/shared';
import { arrangeLayout, layoutBounds, moveContainer } from './map-arrange';
import { edgePath, mapEdges } from './map-edges';
import { focusOrder, layoutGroups, MAP } from './map-layout';

const card = (id: number, category: string): Service => ({
  id,
  name: `s${id}`,
  url: `https://s${id}.test`,
  category,
  description: '',
});
const layout = layoutGroups([card(1, 'A'), card(2, 'B')], ['A', 'B']);

it('keeps the automatic layout without saved positions, or with only unknown ones', () => {
  expect(arrangeLayout(layout, null)).toBe(layout);
  expect(arrangeLayout(layout, { 'group:gone': { x: 1, y: 1 } })).toBe(layout);
});

it('moves a container with its services, keeping the reading order', () => {
  const positions = moveContainer(layout, 'group:A', 50, 500);
  const arranged = arrangeLayout(layout, positions);
  const [first, second] = arranged.containers;
  expect(first).toMatchObject({ x: 50, y: 500 });
  expect(first!.services[0]!.x - first!.x).toBe(layout.containers[0]!.services[0]!.x);
  expect(first!.services[0]!.y - first!.y).toBe(layout.containers[0]!.services[0]!.y);
  expect(second).toMatchObject({ x: layout.containers[1]!.x, y: 0 });
  expect(focusOrder(arranged)).toEqual(focusOrder(layout));
  expect(arranged.height).toBe(500 + first!.h);
});

it('never moves a container past the top left corner, and applies the offset to all', () => {
  expect(moveContainer(layout, 'group:A', -999, -999)['group:A']).toEqual({ x: 0, y: 0 });
  const shifted = moveContainer(layout, 'group:A', 0, 0, { x: 100, y: 0 });
  expect(shifted['group:B']!.x).toBe(layout.containers[1]!.x + 100);
  expect(layoutBounds(arrangeLayout(layout, shifted)).x).toBe(100);
});

it('puts a new container below the arranged ones', () => {
  const arranged = arrangeLayout(layout, { 'group:A': { x: 300, y: 200 } });
  expect(arranged.containers[1]).toMatchObject({
    x: 0,
    y: 200 + layout.containers[0]!.h + MAP.nodeGap,
  });
});

it('joins facing edges, and loops on the right between tiles above one another', () => {
  const tile = (x: number, y: number) => ({ x, y, w: 100, h: 40 });
  expect(edgePath(tile(0, 0), tile(200, 0))).toMatch(/^M100 20 .* 198 20$/);
  expect(edgePath(tile(200, 0), tile(0, 0))).toMatch(/^M200 20 .* 102 20$/);
  expect(edgePath(tile(0, 0), tile(0, 100))).toBe('M100 20 C 144 20, 144 120, 102 120');
  expect(mapEdges(new Map([[1, tile(0, 0)]]), [{ serviceId: 1, dependsOnId: 2 }])).toEqual([]);
});
