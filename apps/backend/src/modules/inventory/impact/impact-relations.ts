/**
 * The relations a person recorded, as they held at one moment. What a source merely reports, and
 * cables, which have no direction, are left out. Nothing is stored here.
 */
import type { DatabaseSync } from 'node:sqlite';
import {
  inventoryDevices,
  inventoryMonitorLinks,
  inventoryTopologyLinks,
  serviceDependencies,
  syncDatabase,
} from '@homora/db';
import { assetsInUse } from '../topology/index.js';
import { monitorKey, type ImpactEdge } from './impact-graph.js';

export type Equipment = { uid: string; name: string };

/** `asOf` is the past moment asked about; null is now. */
export function readImpactRelations(db: DatabaseSync, asOf: number | null) {
  const store = syncDatabase(db);
  const assets = assetsInUse(db);
  const equipment = new Map<string, Equipment>();
  const keyOf = (assetId: number) => {
    const asset = assets.get(assetId);
    if (!asset) return null;
    const key = `equipment:${asset.uid}`;
    equipment.set(key, { uid: asset.uid, name: asset.name });
    return key;
  };
  const held = (since: number, until: number | null = null) =>
    asOf === null ? until === null : since <= asOf && (until === null || until > asOf);
  const edges: ImpactEdge[] = [];
  const add = (
    child: string | null,
    parent: string | null,
    relation: ImpactEdge['relation'],
    undated = false,
  ) => {
    if (child && parent) edges.push({ child, parent, relation, undated });
  };

  for (const row of store.select().from(serviceDependencies).all())
    if (held(row.createdAt))
      add(monitorKey(row.serviceId), monitorKey(row.dependsOnId), 'depends-on');

  const indicators = new Map<string, number>();
  for (const row of store.select().from(inventoryMonitorLinks).all()) {
    const key = keyOf(row.assetId);
    if (!key) continue;
    if (row.isPrimary) indicators.set(key, row.monitorId);
    add(monitorKey(row.monitorId), key, 'linked-to', asOf !== null);
  }

  for (const row of store.select().from(inventoryDevices).all())
    if (row.hostId !== null && held(row.updatedAt))
      add(keyOf(row.assetId), keyOf(row.hostId), 'runs-on');

  const links = store
    .select()
    .from(inventoryTopologyLinks)
    .all()
    .filter((row) => held(row.createdAt, row.endedAt));
  const accessPoints = new Set(
    links.flatMap((row) => (row.accessPointKey === null ? [] : [row.assetId])),
  );
  for (const { assetId, peerAssetId, medium } of links) {
    if (peerAssetId === null) continue;
    if (medium === 'virtual') add(keyOf(assetId), keyOf(peerAssetId), 'runs-on');
    // A wireless link has a direction only when one end is known to be the access point.
    else if (medium === 'wireless' && accessPoints.has(assetId) !== accessPoints.has(peerAssetId)) {
      const [client, point] = accessPoints.has(peerAssetId)
        ? [assetId, peerAssetId]
        : [peerAssetId, assetId];
      add(keyOf(client), keyOf(point), 'wireless');
    }
  }
  return { edges, equipment, indicators };
}
