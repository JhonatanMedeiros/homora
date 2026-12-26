/** The order of an import: what others refer to comes first, archiving after their history. */
import type { InventorySection } from '@homora/contracts';
import type { ImportContext } from '../transfer-context.js';
import { finishAssets, writeAssets } from './transfer-write-assets.js';
import { writeDevices } from './transfer-write-devices.js';
import { writeDiagrams } from './transfer-write-diagrams.js';
import { writeHouse } from './transfer-write-house.js';
import { writeTopologyLinks } from './transfer-write-topology.js';
import {
  writeEnergy,
  writeInstallations,
  writeMaintenance,
  writePlacements,
  writeStoppages,
} from './transfer-write-history.js';
import { writeMonitorLinks, type IncomingMonitor } from './transfer-write-monitors.js';
import {
  writeAddresses,
  writeNetworks,
  writeSubnets,
  writeVlans,
} from './transfer-write-network.js';
import {
  writeCategories,
  writeLocations,
  writeRacks,
  writeTariffs,
} from './transfer-write-places.js';

export type InventoryImport = {
  section?: InventorySection;
  /** Ids of records and diagrams already here that the person wants added as copies. */
  copy?: readonly string[];
  incoming?: readonly IncomingMonitor[];
};

export function writeSection(
  context: ImportContext,
  section: InventorySection,
  input: InventoryImport,
) {
  const copy = new Set(input.copy);
  const incoming = input.incoming ?? [];
  writeCategories(context, section);
  writeLocations(context, section);
  writeRacks(context, section);
  writeAssets(context, section, copy);
  writeStoppages(context, section);
  writeInstallations(context, section);
  writeMaintenance(context, section);
  writePlacements(context, section);
  writeNetworks(context, section);
  writeVlans(context, section);
  writeSubnets(context, section);
  writeAddresses(context, section);
  writeTariffs(context, section);
  writeEnergy(context, section);
  writeMonitorLinks(context, section, incoming);
  writeDevices(context, section);
  finishAssets(context, section);
  // After the archiving: a link in force never names an archived record.
  writeTopologyLinks(context, section);
  writeDiagrams(context, section, { copy, incoming });
  writeHouse(context, section);
}
