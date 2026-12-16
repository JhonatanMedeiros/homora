import type { DatabaseSync } from 'node:sqlite';
import type { InventorySection } from '@homora/contracts';
import {
  inventoryInstallations,
  inventoryMaintenance,
  inventoryMaintenanceParts,
  inventoryMonitorLinks,
  inventoryPlacements,
  inventorySourceLinks,
  inventoryStoppages,
  syncDatabase,
} from '@homora/db';
import { assetUids, monitorRefs, rackUids } from '../transfer-ids.js';

type History = Pick<
  InventorySection,
  'installations' | 'stoppages' | 'maintenance' | 'placements' | 'monitors' | 'sources'
>;

export function readHistory(db: DatabaseSync): History {
  const store = syncDatabase(db);
  const uid = assetUids(db);
  const racks = rackUids(db);
  const watched = monitorRefs(db);
  const known = (id: number | null) => (id === null ? null : (uid.get(id) ?? null));
  const replaced = store.select().from(inventoryMaintenanceParts).all();
  return {
    installations: store
      .select()
      .from(inventoryInstallations)
      .orderBy(inventoryInstallations.id)
      .all()
      .map((row) => ({
        componentUid: known(row.componentId),
        componentName: row.componentName,
        hostUid: known(row.hostId),
        hostName: row.hostName,
        slot: row.slot,
        note: row.note,
        installedOn: row.installedOn,
        removedOn: row.removedOn,
      })),
    stoppages: store
      .select()
      .from(inventoryStoppages)
      .orderBy(inventoryStoppages.id)
      .all()
      .map((row) => ({
        assetUid: uid.get(row.assetId)!,
        stoppedOn: row.stoppedOn,
        restoredOn: row.restoredOn,
      })),
    maintenance: store
      .select()
      .from(inventoryMaintenance)
      .orderBy(inventoryMaintenance.performedOn, inventoryMaintenance.id)
      .all()
      .map((row) => ({
        assetUid: uid.get(row.assetId)!,
        performedOn: row.performedOn,
        summary: row.summary,
        details: row.details,
        nextReview: row.nextReview,
        author: row.author,
        parts: replaced
          .filter((part) => part.maintenanceId === row.id)
          .map((part) => ({ assetUid: known(part.assetId), label: part.label })),
      })),
    placements: store
      .select()
      .from(inventoryPlacements)
      .all()
      .map((row) => ({
        assetUid: uid.get(row.assetId)!,
        rackUid: racks.get(row.rackId)!,
        startU: row.startU,
        heightU: row.heightU,
        released: row.releasedAt !== null,
      })),
    monitors: store
      .select()
      .from(inventoryMonitorLinks)
      .all()
      .map((row) => ({
        assetUid: uid.get(row.assetId)!,
        monitor: watched.get(row.monitorId)!,
        primary: row.isPrimary,
      })),
    sources: store
      .select()
      .from(inventorySourceLinks)
      .all()
      .map((row) => ({
        assetUid: uid.get(row.assetId)!,
        provider: row.provider,
        label: row.label,
      })),
  };
}
