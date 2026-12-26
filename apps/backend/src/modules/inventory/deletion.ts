/**
 * Permanent deletion. A person sees what it affects and confirms that exact picture; installed
 * parts are taken out first. Histories of other records keep the name it had, and linked services,
 * probes and other equipment are never touched.
 */
import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { and, count, eq, isNull, or } from 'drizzle-orm';
import type { DeletionImpact } from '@homora/contracts';
import {
  inventoryAddresses,
  inventoryAssets,
  inventoryConsumption,
  inventoryDiagramNodes,
  inventoryDiagrams,
  inventoryInstallations,
  inventoryMaintenance,
  inventoryMaintenanceParts,
  inventoryMonitorLinks,
  inventoryReadings,
  inventorySourceLinks,
  inventoryTopologyLinks,
  syncDatabase,
} from '@homora/db';
import { atomically } from '../../core/atomically.js';
import { serverToday } from './assets/index.js';
import { keepNameInDiagrams } from './diagrams/index.js';
import { InventoryError } from './errors.js';
import { restartComparisonFor } from './network-comparison.js';
import { activeInstallation, closeInstallation } from './history/index.js';
import { assetRow, floorOfRecord } from './lookups.js';
import { retirementPreview } from './history/index.js';

const installs = inventoryInstallations;
const counted = (query: { get: () => { n: number } | undefined }) => query.get()?.n ?? 0;

export function deletionImpact(db: DatabaseSync, uid: string): DeletionImpact {
  const store = syncDatabase(db);
  const row = assetRow(db, uid);
  const held = retirementPreview(db, uid);
  const n = { n: count() };
  const diagrams = store
    .selectDistinct({ name: inventoryDiagrams.name })
    .from(inventoryDiagramNodes)
    .innerJoin(inventoryDiagrams, eq(inventoryDiagrams.id, inventoryDiagramNodes.diagramId))
    .where(eq(inventoryDiagramNodes.assetId, row.id))
    .all();
  const facts = {
    name: row.name,
    parts: held.parts,
    history: counted(
      store
        .select(n)
        .from(installs)
        .where(or(eq(installs.componentId, row.id), eq(installs.hostId, row.id))),
    ),
    maintenance: counted(
      store.select(n).from(inventoryMaintenance).where(eq(inventoryMaintenance.assetId, row.id)),
    ),
    monitorLinks: counted(
      store.select(n).from(inventoryMonitorLinks).where(eq(inventoryMonitorLinks.assetId, row.id)),
    ),
    sources: counted(
      store.select(n).from(inventorySourceLinks).where(eq(inventorySourceLinks.assetId, row.id)),
    ),
    rack: held.rack?.name ?? null,
    addresses: held.addresses,
    diagrams: diagrams.map((diagram) => diagram.name),
    floor: floorOfRecord(db, row.id),
    topologyLinks: counted(
      store
        .select(n)
        .from(inventoryTopologyLinks)
        .where(
          or(
            eq(inventoryTopologyLinks.assetId, row.id),
            eq(inventoryTopologyLinks.peerAssetId, row.id),
          ),
        ),
    ),
    energy:
      counted(
        store.select(n).from(inventoryConsumption).where(eq(inventoryConsumption.assetId, row.id)),
      ) +
      counted(store.select(n).from(inventoryReadings).where(eq(inventoryReadings.assetId, row.id))),
  };
  const fingerprint = createHash('sha256')
    .update(JSON.stringify([row.version, facts]))
    .digest('hex');
  return { ...facts, fingerprint };
}

export function deleteAsset(db: DatabaseSync, uid: string, fingerprint: string) {
  atomically(db, () => {
    const store = syncDatabase(db);
    const impact = deletionImpact(db, uid);
    if (impact.fingerprint !== fingerprint) throw new InventoryError('inventory-confirmation');
    if (impact.parts.length > 0) throw new InventoryError('inventory-has-components');
    const row = assetRow(db, uid);
    const installed = activeInstallation(db, row.id);
    const today = serverToday();
    if (installed)
      closeInstallation(
        db,
        installed.id,
        today < installed.installedOn ? installed.installedOn : today,
      );
    restartComparisonFor(db, row.id);
    // What outlives the record remembers the name it had last.
    store
      .update(installs)
      .set({ componentName: row.name })
      .where(eq(installs.componentId, row.id))
      .run();
    store.update(installs).set({ hostName: row.name }).where(eq(installs.hostId, row.id)).run();
    store
      .update(inventoryMaintenanceParts)
      .set({ label: row.name })
      .where(eq(inventoryMaintenanceParts.assetId, row.id))
      .run();
    keepNameInDiagrams(db, row);
    store
      .update(inventoryAddresses)
      .set({ releasedAt: Date.now() })
      .where(and(eq(inventoryAddresses.assetId, row.id), isNull(inventoryAddresses.releasedAt)))
      .run();
    store.delete(inventoryAssets).where(eq(inventoryAssets.id, row.id)).run();
  });
}
