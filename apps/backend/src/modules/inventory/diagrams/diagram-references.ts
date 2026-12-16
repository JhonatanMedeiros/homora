/** How a diagram node points at a record or a service, and what is known about it now. */
import type { DatabaseSync } from 'node:sqlite';
import { eq, inArray, sql } from 'drizzle-orm';
import type { DiagramNode, DiagramNodeInput } from '@homora/contracts';
import {
  inventoryAssets,
  inventoryDiagramNodes,
  inventoryDiagrams,
  inventoryMonitorLinks,
  monitors,
  syncDatabase,
} from '@homora/db';
import { InventoryError } from '../errors.js';
import { assetRow, type AssetRow } from '../lookups.js';
import type { MonitorStates } from '../monitor-links.js';

const nodes = inventoryDiagramNodes;
type NodeRow = typeof nodes.$inferSelect;

/**
 * What outlives a deleted record keeps the name it had last. The diagrams count as changed, so
 * a copy opened before the deletion cannot be saved over it.
 */
export function keepNameInDiagrams(db: DatabaseSync, asset: AssetRow) {
  const store = syncDatabase(db);
  const holding = store
    .select({ id: nodes.diagramId })
    .from(nodes)
    .where(eq(nodes.assetId, asset.id));
  store
    .update(inventoryDiagrams)
    .set({ version: sql`${inventoryDiagrams.version} + 1`, updatedAt: Date.now() })
    .where(inArray(inventoryDiagrams.id, holding))
    .run();
  store.update(nodes).set({ label: asset.name }).where(eq(nodes.assetId, asset.id)).run();
}

/** The stored target of a node, with the current name of what it references. */
export function storedReference(db: DatabaseSync, node: DiagramNodeInput) {
  const nothing = { assetId: null, monitorId: null, label: node.label };
  if (node.kind === 'asset' && node.assetUid !== null) {
    const asset = assetRow(db, node.assetUid);
    return { ...nothing, assetId: asset.id, label: asset.name };
  }
  if (node.kind === 'service' && node.monitorId !== null) {
    const found = syncDatabase(db)
      .select()
      .from(monitors)
      .where(eq(monitors.id, node.monitorId))
      .get();
    if (!found) throw new InventoryError('service-not-found');
    return { ...nothing, monitorId: found.id, label: found.name };
  }
  return nothing;
}

/** Reads nodes with their references resolved: current names, and status where it is watched. */
export function describeNodes(
  db: DatabaseSync,
  rows: readonly NodeRow[],
  states: MonitorStates,
): DiagramNode[] {
  const store = syncDatabase(db);
  const current = states();
  const assets = new Map(
    store
      .select()
      .from(inventoryAssets)
      .all()
      .map((asset) => [asset.id, asset]),
  );
  const names = new Map(
    store
      .select({ id: monitors.id, name: monitors.name })
      .from(monitors)
      .all()
      .map((monitor) => [monitor.id, monitor.name]),
  );
  const primary = new Map(
    store
      .select()
      .from(inventoryMonitorLinks)
      .where(eq(inventoryMonitorLinks.isPrimary, true))
      .all()
      .map((link) => [link.assetId, link.monitorId]),
  );
  const observed = (monitorId: number | undefined) =>
    monitorId === undefined
      ? null
      : (current.get(monitorId) ?? { status: 'unknown' as const, stale: false, checkedAt: null });
  return rows.map((row) => {
    const asset = row.assetId === null ? undefined : assets.get(row.assetId);
    const service = row.monitorId === null ? undefined : names.get(row.monitorId);
    const base = {
      id: row.nodeId,
      kind: row.kind,
      assetUid: asset?.uid ?? null,
      monitorId: service === undefined ? null : row.monitorId,
      label: asset?.name ?? service ?? row.label,
      x: row.x,
      y: row.y,
      width: row.width,
      height: row.height,
    };
    if (row.kind === 'asset')
      return {
        ...base,
        reference: asset ? (asset.archivedAt === null ? 'present' : 'archived') : 'missing',
        observed: asset ? observed(primary.get(asset.id)) : null,
      };
    if (row.kind === 'service')
      return {
        ...base,
        reference: service === undefined ? 'missing' : 'present',
        observed: service === undefined ? null : observed(row.monitorId!),
      };
    return { ...base, reference: null, observed: null };
  });
}
