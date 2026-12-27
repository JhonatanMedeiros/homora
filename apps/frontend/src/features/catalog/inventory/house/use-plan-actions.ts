/** What can be done to one floor, the same from the plan, its menu and the panels beside it. */
import { useState } from 'react';
import type { HouseFloor } from '@homora/contracts';
import { HOUSE_LIMITS, type WallMaterial } from '@homora/shared';
import {
  addRoom,
  moveAccessPoint,
  moveRoom,
  newRoom,
  patchRoom,
  placeAccessPoint,
  removeAccessPoint,
  removeRoom,
  resizeRoom,
  setWall,
  spotForRoom,
} from './house-model';
import type { Equipment, Selection } from './plan-canvas';
import type { HouseEditing } from './use-house-editor';

/** Access points first: they are what is most likely being placed. */
const RANK: Partial<Record<NonNullable<Equipment['deviceType']>, number>> = {
  'access-point': 0,
  router: 1,
};
const rank = (item: Equipment) => (item.deviceType ? (RANK[item.deviceType] ?? 2) : 2);

export function usePlanActions(
  editor: HouseEditing,
  floor: HouseFloor,
  equipment: ReadonlyMap<string, Equipment>,
) {
  const [picked, select] = useState<Selection>(null);
  // What was removed or undone is no longer selected.
  const selection =
    picked &&
    (picked.type === 'room'
      ? floor.rooms.some((room) => room.id === picked.id)
      : floor.accessPoints.some((point) => point.assetUid === picked.id))
      ? picked
      : null;
  const selectedRoom =
    selection?.type === 'room' ? floor.rooms.find((room) => room.id === selection.id) : undefined;
  const placed = new Set(
    editor.floors.flatMap((item) => item.accessPoints.map((point) => point.assetUid)),
  );
  const candidates = [...equipment.values()]
    .filter((item) => !placed.has(item.uid) && item.unavailable !== 'archived')
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));

  return {
    selection,
    selectedRoom,
    candidates,
    select,
    selectRoom: (id: string) => select({ type: 'room', id }),
    selectPoint: (id: string) => select({ type: 'point', id }),
    add: (at?: { x: number; y: number }) => {
      const free = spotForRoom(floor, at);
      if (!free) return;
      const room = newRoom(floor, free);
      editor.change(addRoom(floor.uid, room));
      select({ type: 'room', id: room.id });
    },
    patch: (id: string, patch: Parameters<typeof patchRoom>[2]) =>
      editor.change(patchRoom(floor.uid, id, patch)),
    swap: (id: string) => {
      const room = floor.rooms.find((item) => item.id === id);
      if (room) editor.change(patchRoom(floor.uid, id, { width: room.height, height: room.width }));
    },
    moveRoom: (id: string, dx: number, dy: number) =>
      editor.change(moveRoom(floor.uid, id, dx, dy)),
    resizeRoom: (id: string, dx: number, dy: number) =>
      editor.change(resizeRoom(floor.uid, id, dx, dy)),
    remove: (id: string) => editor.change(removeRoom(floor.uid, id)),
    wall: (a: string, b: string, material: WallMaterial) =>
      editor.change(setWall(floor.uid, a, b, material)),
    place: (assetUid: string, at?: { x: number; y: number }) => {
      const room = selectedRoom ?? floor.rooms[0];
      const start = at ?? (room && { x: room.x + room.width / 2, y: room.y + room.height / 2 });
      if (!start) return;
      let { x } = start;
      // Not exactly under one already there, where it could not be picked.
      while (floor.accessPoints.some((point) => point.x === x && point.y === start.y))
        x += 2 * HOUSE_LIMITS.accessPointStep;
      editor.change(placeAccessPoint(floor.uid, assetUid, { x, y: start.y }));
      select({ type: 'point', id: assetUid });
    },
    movePoint: (assetUid: string, x: number, y: number) =>
      editor.change(moveAccessPoint(floor.uid, assetUid, { x, y })),
    unplace: (assetUid: string) => editor.change(removeAccessPoint(floor.uid, assetUid)),
  };
}
export type PlanActions = ReturnType<typeof usePlanActions>;
