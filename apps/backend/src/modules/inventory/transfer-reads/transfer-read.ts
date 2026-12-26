/** The inventory as a file section: every record with its history, named by opaque ids. */
import type { DatabaseSync } from 'node:sqlite';
import type { InventorySection } from '@homora/contracts';
import { inventoryAssets, inventoryCategories, inventoryLocations, syncDatabase } from '@homora/db';
import { currencyDigits, fromMinorUnits } from '@homora/shared';
import { storedSpecs } from '../assets/index.js';
import { listCategories } from '../places/index.js';
import { listLocations } from '../places/index.js';
import { listRacks } from '../places/index.js';
import { readDevices } from './transfer-read-devices.js';
import { readFloors } from '../house/index.js';
import { readDiagrams } from './transfer-read-diagrams.js';
import { readTopologyLinks } from './transfer-read-topology.js';
import { readRecords } from './transfer-read-records.js';

function readAssets(db: DatabaseSync): InventorySection['assets'] {
  const store = syncDatabase(db);
  const uids = (table: typeof inventoryCategories | typeof inventoryLocations) =>
    new Map(
      store
        .select({ id: table.id, uid: table.uid })
        .from(table)
        .all()
        .map((row) => [row.id, row.uid]),
    );
  const categories = uids(inventoryCategories);
  const locations = uids(inventoryLocations);
  return store
    .select()
    .from(inventoryAssets)
    .orderBy(inventoryAssets.id)
    .all()
    .map((row) => ({
      uid: row.uid,
      categoryUid: categories.get(row.categoryId)!,
      locationUid: row.locationId === null ? null : locations.get(row.locationId)!,
      name: row.name,
      manufacturer: row.manufacturer,
      model: row.model,
      serial: row.serial,
      assetTag: row.assetTag,
      supplier: row.supplier,
      purchaseDate: row.purchaseDate,
      amount:
        row.amountMinor === null
          ? null
          : fromMinorUnits(row.amountMinor, currencyDigits(row.currency!)),
      currency: row.currency,
      warrantyUntil: row.warrantyUntil,
      notes: row.notes,
      locationNote: row.locationNote,
      specs: storedSpecs(row.specs),
      lifecycle: row.lifecycle,
      nextReview: row.nextReview,
      archived: row.archivedAt !== null,
      endedOn: row.endedOn,
    }));
}

export function readInventory(db: DatabaseSync): InventorySection {
  const house = readFloors(db);
  return {
    categories: listCategories(db).map(({ uid, key, name, kind, fields }) => ({
      uid,
      key,
      name,
      kind,
      fields,
    })),
    locations: listLocations(db).map(({ uid, name, parentUid, note }) => ({
      uid,
      name,
      parentUid,
      note,
    })),
    racks: listRacks(db).map(({ uid, name, heightU, locationUid }) => ({
      uid,
      name,
      heightU,
      locationUid,
    })),
    assets: readAssets(db),
    ...readDevices(db),
    ...readTopologyLinks(db),
    ...readRecords(db),
    diagrams: readDiagrams(db),
    // Left out without a plan, so such a file stays readable by earlier releases.
    ...(house.length > 0 ? { house } : {}),
  };
}
