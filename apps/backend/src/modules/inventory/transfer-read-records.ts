/** Everything that hangs from records and places. */
import type { DatabaseSync } from 'node:sqlite';
import type { InventorySection } from '@homora/contracts';
import { listTariffs } from './energy-records.js';
import { readEnergy } from './transfer-read-energy.js';
import { readHistory } from './transfer-read-history.js';
import { readNetworks } from './transfer-read-network.js';

type Records = Omit<InventorySection, 'categories' | 'locations' | 'racks' | 'assets' | 'diagrams'>;

export function readRecords(db: DatabaseSync): Records {
  return {
    ...readHistory(db),
    ...readNetworks(db),
    ...readEnergy(db),
    tariffs: listTariffs(db).map(({ id: _id, ...tariff }) => tariff),
  };
}
