/**
 * On which days a record's own figures count. A record counts every day it is in use: out of use
 * from the day after its stoppage until the day it is restored, and both those days count. A part
 * counts only while installed in a device without figures for those days, so nothing is added
 * twice, and a loose spare draws nothing.
 */
import type { DatabaseSync } from 'node:sqlite';
import {
  inventoryAssets,
  inventoryConsumption,
  inventoryInstallations,
  inventoryStoppages,
  syncDatabase,
} from '@homora/db';
import { dayNumber, type DayRange } from '@homora/shared';

const FOREVER = 1_000_000;

export function energyData(db: DatabaseSync) {
  const store = syncDatabase(db);
  return {
    assets: new Map(
      store
        .select()
        .from(inventoryAssets)
        .all()
        .map((row) => [row.id, row]),
    ),
    consumption: store.select().from(inventoryConsumption).all(),
    stays: store.select().from(inventoryInstallations).all(),
    stoppages: store.select().from(inventoryStoppages).all(),
  };
}
export type EnergyData = ReturnType<typeof energyData>;

function subtract(from: DayRange, holes: readonly DayRange[]): DayRange[] {
  let left = [from];
  for (const hole of holes)
    left = left.flatMap((range) => {
      if (hole.to < range.from || hole.from > range.to) return [range];
      const parts: DayRange[] = [];
      if (hole.from > range.from) parts.push({ from: range.from, to: hole.from - 1 });
      if (hole.to < range.to) parts.push({ from: hole.to + 1, to: range.to });
      return parts;
    });
  return left;
}

/** The days both lists share. */
function intersect(a: readonly DayRange[], b: readonly DayRange[]): DayRange[] {
  return a.flatMap((x) =>
    b.flatMap((y) => {
      const from = Math.max(x.from, y.from);
      const to = Math.min(x.to, y.to);
      return from <= to ? [{ from, to }] : [];
    }),
  );
}

/** The days a device has both watts and hours recorded. */
function knownDays(data: EnergyData, assetId: number): DayRange[] {
  const entries = data.consumption
    .filter((entry) => entry.assetId === assetId)
    .sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));
  return entries.flatMap((entry, index) => {
    if (entry.wattsMilli === null || entry.hoursCenti === null) return [];
    const next = entries[index + 1];
    const to = next ? dayNumber(next.effectiveFrom) - 1 : FOREVER;
    return [{ from: dayNumber(entry.effectiveFrom), to }];
  });
}

/**
 * The days a record is in use. Each stoppage takes out the days after its last day in use, up to
 * but not including its restoration; an open stoppage takes out everything after it.
 */
function inUse(data: EnergyData, assetId: number): DayRange[] {
  const holes = data.stoppages
    .filter((stoppage) => stoppage.assetId === assetId)
    .map((stoppage) => ({
      from: dayNumber(stoppage.stoppedOn) + 1,
      to: stoppage.restoredOn ? dayNumber(stoppage.restoredOn) - 1 : FOREVER,
    }))
    .filter((hole) => hole.from <= hole.to);
  return subtract({ from: -FOREVER, to: FOREVER }, holes);
}

export function countedDays(data: EnergyData, assetId: number, depth = 0): DayRange[] {
  const asset = data.assets.get(assetId);
  if (!asset || depth > 16) return [];
  const own = inUse(data, assetId);
  if (asset.kind === 'equipment') return own;
  return data.stays
    .filter((stay) => stay.componentId === assetId && stay.hostId !== null)
    .flatMap((stay) => {
      // The day of removal belongs to what comes next.
      const range = {
        from: dayNumber(stay.installedOn),
        to: stay.removedOn ? dayNumber(stay.removedOn) - 1 : FOREVER,
      };
      if (range.to < range.from) return [];
      const host = data.assets.get(stay.hostId!)!;
      const open = intersect(subtract(range, knownDays(data, host.id)), own);
      // A part inside another part follows where that one counts.
      return intersect(open, countedDays(data, host.id, depth + 1));
    });
}

/** The device whose own figures already cover a part that is installed now. */
export function coveredBy(data: EnergyData, assetId: number) {
  let current = assetId;
  for (let depth = 0; depth < 16; depth++) {
    const part = current;
    const stay = data.stays.find(
      (item) => item.componentId === part && item.removedOn === null && item.hostId !== null,
    );
    if (!stay) return null;
    const host = data.assets.get(stay.hostId!)!;
    if (knownDays(data, host.id).length > 0) return host.name;
    current = host.id;
  }
  return null;
}
