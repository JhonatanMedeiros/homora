/**
 * Floors of the house plan that are not here are added after the ones that are; a floor already
 * here is left as it is. A record that already stands on a floor stays there.
 */
import type { InventorySection } from '@homora/contracts';
import { HOUSE_LIMITS } from '@homora/shared';
import { readFloors, replaceFloors } from '../house/index.js';
import { InventoryError } from '../errors.js';
import { attempt, local, localOrNull, notice, type ImportContext } from '../transfer-context.js';

export function writeHouse(context: ImportContext, section: InventorySection) {
  for (const floor of section.house ?? []) {
    const held = readFloors(context.db);
    if (held.some((other) => other.uid === floor.uid)) continue;
    const placed = new Set(
      held.flatMap((other) => other.accessPoints.map((point) => point.assetUid)),
    );
    const accessPoints = floor.accessPoints
      .map((point) => ({ ...point, assetUid: local(context, point.assetUid) }))
      .filter((point) => !placed.has(point.assetUid));
    if (accessPoints.length < floor.accessPoints.length) notice(context, 'not-added', floor.name);
    const rooms = floor.rooms.map((room) => ({
      ...room,
      locationUid: localOrNull(context, room.locationUid),
    }));
    attempt(context, floor.name, () => {
      if (held.length >= HOUSE_LIMITS.floors) throw new InventoryError('inventory-limit');
      replaceFloors(context.db, [...held, { ...floor, rooms, accessPoints }]);
    });
  }
}
