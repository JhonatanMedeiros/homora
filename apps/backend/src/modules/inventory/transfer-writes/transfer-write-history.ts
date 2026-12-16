/** Histories, positions and energy of the records this import creates, and of no other. */
import type { InventorySection } from '@homora/contracts';
import {
  inventoryInstallations,
  inventoryMaintenance,
  inventoryMaintenanceParts,
  inventoryPlacements,
  inventoryStoppages,
  syncDatabase,
} from '@homora/db';
import { eq } from 'drizzle-orm';
import { addReading, setConsumption } from '../energy/index.js';
import { InventoryError } from '../errors.js';
import { requireNoCycle, slotTaken } from '../history/index.js';
import { assetRow } from '../lookups.js';
import { rackRange } from '../places/index.js';
import { rackRow } from '../places/index.js';
import { attempt, local, type ImportContext } from '../transfer-context.js';

const rowOf = (context: ImportContext, fileUid: string) =>
  assetRow(context.db, local(context, fileUid));

/** A stay in progress must be one the interface could have made. */
function requireStay(context: ImportContext, item: InventorySection['installations'][number]) {
  if (item.removedOn !== null) return;
  const component = item.componentUid && rowOf(context, item.componentUid);
  const host = item.hostUid && rowOf(context, item.hostUid);
  if (!component || !host || component.kind !== 'component')
    throw new InventoryError('inventory-invalid-target');
  requireNoCycle(context.db, component, host);
  if (slotTaken(context.db, host.id, item.slot, component.id))
    throw new InventoryError('inventory-slot-taken');
}

export function writeInstallations(context: ImportContext, section: InventorySection) {
  for (const item of section.installations) {
    const sides = [item.componentUid, item.hostUid].filter((uid) => uid !== null);
    if (sides.length === 0 || !sides.every((uid) => context.fresh.has(uid))) continue;
    attempt(context, item.componentName, () => {
      requireStay(context, item);
      const { componentUid, hostUid, ...fields } = item;
      syncDatabase(context.db)
        .insert(inventoryInstallations)
        .values({
          ...fields,
          componentId: componentUid ? rowOf(context, componentUid).id : null,
          hostId: hostUid ? rowOf(context, hostUid).id : null,
          createdAt: Date.now(),
        })
        .run();
    });
  }
}

/**
 * The periods of each record created by this import. Its closed periods come from the file, and
 * its open one from `endedOn`, the date the file gives it as out of use. That date is replaced
 * here because creating a retired record opens a period of its own.
 */
export function writeStoppages(context: ImportContext, section: InventorySection) {
  const store = syncDatabase(context.db);
  const closedBy = new Map<string, typeof section.stoppages>();
  for (const stoppage of section.stoppages)
    if (stoppage.restoredOn !== null && stoppage.restoredOn >= stoppage.stoppedOn)
      closedBy.set(stoppage.assetUid, [...(closedBy.get(stoppage.assetUid) ?? []), stoppage]);
  for (const item of section.assets) {
    if (!context.fresh.has(item.uid)) continue;
    const assetId = rowOf(context, item.uid).id;
    store.delete(inventoryStoppages).where(eq(inventoryStoppages.assetId, assetId)).run();
    for (const stoppage of closedBy.get(item.uid) ?? [])
      store
        .insert(inventoryStoppages)
        .values({
          assetId,
          stoppedOn: stoppage.stoppedOn,
          restoredOn: stoppage.restoredOn,
          createdAt: Date.now(),
        })
        .run();
    if (item.endedOn !== null)
      store
        .insert(inventoryStoppages)
        .values({ assetId, stoppedOn: item.endedOn, restoredOn: null, createdAt: Date.now() })
        .run();
  }
}

export function writeMaintenance(context: ImportContext, section: InventorySection) {
  const store = syncDatabase(context.db);
  for (const { assetUid, parts, ...fields } of section.maintenance) {
    if (!context.fresh.has(assetUid)) continue;
    attempt(context, fields.summary, () => {
      const now = Date.now();
      const created = store
        .insert(inventoryMaintenance)
        .values({
          ...fields,
          assetId: rowOf(context, assetUid).id,
          createdAt: now,
          updatedAt: now,
        })
        .returning({ id: inventoryMaintenance.id })
        .get();
      for (const part of parts) {
        const known = part.assetUid && context.fresh.has(part.assetUid);
        store
          .insert(inventoryMaintenanceParts)
          .values({
            maintenanceId: created.id,
            assetId: known ? rowOf(context, part.assetUid!).id : null,
            label: part.label,
          })
          .run();
      }
    });
  }
}

export function writePlacements(context: ImportContext, section: InventorySection) {
  for (const item of section.placements) {
    if (!context.fresh.has(item.assetUid)) continue;
    attempt(context, item.assetUid, () => {
      const asset = rowOf(context, item.assetUid);
      const rack = rackRow(context.db, local(context, item.rackUid));
      if (!item.released && rackRange(context.db, rack.id, item, asset.id) !== 'free')
        throw new InventoryError('inventory-rack-overlap');
      syncDatabase(context.db)
        .insert(inventoryPlacements)
        .values({
          assetId: asset.id,
          rackId: rack.id,
          startU: item.startU,
          heightU: item.heightU,
          releasedAt: item.released ? Date.now() : null,
        })
        .run();
    });
  }
}

export function writeEnergy(context: ImportContext, section: InventorySection) {
  for (const { assetUid, ...input } of section.consumption) {
    if (context.fresh.has(assetUid))
      attempt(context, input.effectiveFrom, () =>
        setConsumption(context.db, local(context, assetUid), input),
      );
  }
  for (const { assetUid, ...input } of section.readings) {
    if (context.fresh.has(assetUid))
      attempt(context, input.readOn, () => addReading(context.db, local(context, assetUid), input));
  }
}
