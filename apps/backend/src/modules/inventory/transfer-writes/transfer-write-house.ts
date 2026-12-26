/**
 * Floors of the house plan that are not here are added after the ones that are; a floor already
 * here is left as it is. A record that already stands on a floor stays there.
 */
import type { HouseFloor, InventorySection } from '@homora/contracts';
import { HOUSE_LIMITS } from '@homora/shared';
import { readFloors, recordsByUid, replaceFloors } from '../house/index.js';
import { attempt, local, localOrNull, notice, type ImportContext } from '../transfer-context.js';

/** The access points a floor can bring here, and what to report of those it cannot. */
function accessPointsFor(
  context: ImportContext,
  section: InventorySection,
  floor: HouseFloor,
  held: readonly HouseFloor[],
) {
  const placed = new Set(held.flatMap((other) => other.accessPoints.map((item) => item.assetUid)));
  const records = recordsByUid(context.db);
  const kept: HouseFloor['accessPoints'] = [];
  const skipped: (string | undefined)[] = [];
  for (const point of floor.accessPoints) {
    const assetUid = local(context, point.assetUid);
    const record = records.get(assetUid);
    if (record?.kind === 'equipment' && !placed.has(assetUid)) kept.push({ ...point, assetUid });
    else
      skipped.push(
        record?.name ?? section.assets.find((item) => item.uid === point.assetUid)?.name,
      );
  }
  return { kept, skipped };
}

export function writeHouse(context: ImportContext, section: InventorySection) {
  for (const floor of section.house ?? []) {
    const held = readFloors(context.db);
    if (held.some((other) => other.uid === floor.uid)) continue;
    if (held.length >= HOUSE_LIMITS.floors) {
      notice(context, 'house-floor-limit', floor.name);
      continue;
    }
    const { kept, skipped } = accessPointsFor(context, section, floor, held);
    const rooms = floor.rooms.map((room) => ({
      ...room,
      locationUid: localOrNull(context, room.locationUid),
    }));
    const added = attempt(context, floor.name, () => {
      replaceFloors(context.db, [...held, { ...floor, rooms, accessPoints: kept }]);
    });
    if (!added) continue;
    for (const item of skipped)
      notice(
        context,
        item === undefined ? 'house-point-unknown' : 'house-point-skipped',
        floor.name,
        item,
      );
  }
}
