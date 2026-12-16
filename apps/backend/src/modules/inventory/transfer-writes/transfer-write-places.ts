/** Categories, places, racks and rates: matched to what is here before anything is created. */
import type { InventorySection } from '@homora/contracts';
import { createCategory, listCategories } from '../places/index.js';
import { listTariffs, setTariff } from '../energy/index.js';
import { createLocation, listLocations } from '../places/index.js';
import { createRack, listRacks } from '../places/index.js';
import { attempt, localOrNull, notice, type ImportContext } from '../transfer-context.js';

const same = (a: string, b: string) => a.toLocaleLowerCase('en') === b.toLocaleLowerCase('en');

export function writeCategories(context: ImportContext, section: InventorySection) {
  for (const item of section.categories) {
    const held = listCategories(context.db);
    if (held.some((other) => other.uid === item.uid)) continue;
    const found = held.find(
      (other) =>
        other.kind === item.kind &&
        ((item.key !== null && other.key === item.key) ||
          (item.name !== '' && same(other.name, item.name))),
    );
    if (found) {
      context.ids.set(item.uid, found.uid);
      notice(context, 'reused', item.name || item.key!);
      continue;
    }
    const { uid, name, kind, fields } = item;
    attempt(context, name, () => createCategory(context.db, { name, kind, fields }, { uid }));
  }
}

/** Parents come before what they contain, whatever order the file lists them in. */
export function writeLocations(context: ImportContext, section: InventorySection) {
  let waiting = section.locations;
  const listed = new Set(waiting.map((item) => item.uid));
  const done = new Set<string>();
  const ready = (item: InventorySection['locations'][number]) =>
    item.parentUid === null || !listed.has(item.parentUid) || done.has(item.parentUid);
  for (
    let next = waiting.filter((item) => ready(item));
    next.length > 0;
    next = waiting.filter((item) => ready(item))
  ) {
    for (const item of next) {
      placeLocation(context, item);
      done.add(item.uid);
    }
    waiting = waiting.filter((item) => !done.has(item.uid));
  }
  for (const item of waiting) notice(context, 'not-added', item.name);
}

function placeLocation(context: ImportContext, item: InventorySection['locations'][number]) {
  const held = listLocations(context.db);
  if (held.some((other) => other.uid === item.uid)) return;
  const parentUid = localOrNull(context, item.parentUid);
  const found = held.find((other) => other.parentUid === parentUid && same(other.name, item.name));
  if (found) {
    context.ids.set(item.uid, found.uid);
    notice(context, 'reused', item.name);
    return;
  }
  const { uid, name, note } = item;
  attempt(context, name, () => createLocation(context.db, { name, note, parentUid }, { uid }));
}

export function writeRacks(context: ImportContext, section: InventorySection) {
  const held = new Set(listRacks(context.db).map((rack) => rack.uid));
  for (const { uid, name, heightU, locationUid } of section.racks) {
    if (held.has(uid)) continue;
    const place = localOrNull(context, locationUid);
    attempt(context, name, () =>
      createRack(context.db, { name, heightU, locationUid: place }, { uid }),
    );
  }
}

const rateKey = (item: { currency: string; effectiveFrom: string }) =>
  `${item.currency} ${item.effectiveFrom}`;

/** A rate already recorded for a currency and date is left as it is. */
export function writeTariffs(context: ImportContext, section: InventorySection) {
  const held = new Set(listTariffs(context.db).map((tariff) => rateKey(tariff)));
  for (const tariff of section.tariffs) {
    if (held.has(rateKey(tariff))) continue;
    attempt(context, rateKey(tariff), () => setTariff(context.db, tariff));
  }
}
