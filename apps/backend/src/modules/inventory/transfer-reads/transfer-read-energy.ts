import type { DatabaseSync } from 'node:sqlite';
import type { InventorySection } from '@homora/contracts';
import { inventoryConsumption, inventoryReadings, syncDatabase } from '@homora/db';
import { plain } from '../energy/index.js';
import { assetUids } from '../transfer-ids.js';

export function readEnergy(db: DatabaseSync): Pick<InventorySection, 'consumption' | 'readings'> {
  const store = syncDatabase(db);
  const uid = assetUids(db);
  return {
    consumption: store
      .select()
      .from(inventoryConsumption)
      .orderBy(inventoryConsumption.id)
      .all()
      .map((row) => ({
        assetUid: uid.get(row.assetId)!,
        effectiveFrom: row.effectiveFrom,
        watts: row.wattsMilli === null ? null : plain(row.wattsMilli, 3),
        hours: row.hoursCenti === null ? null : plain(row.hoursCenti, 2),
        currency: row.currency,
        note: row.note,
      })),
    readings: store
      .select()
      .from(inventoryReadings)
      .orderBy(inventoryReadings.id)
      .all()
      .map((row) => ({
        assetUid: uid.get(row.assetId)!,
        readOn: row.readOn,
        watts: plain(row.wattsMilli, 3),
        note: row.note,
      })),
  };
}
