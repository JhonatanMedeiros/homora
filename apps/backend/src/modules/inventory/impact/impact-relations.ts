/**
 * The relations a person recorded, each able to say whether it held at a given moment. What a source merely reports, and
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
/** The monitor chosen to stand for a piece of equipment; undated when the choice keeps no date. */
export type Indicator = { monitorId: number; undated: boolean };

type Holds = ImpactEdge['holds'];

/**
 * For an incident that is over, what held at the moment is used even if it ended later. For one
 * still going, a relation ended since was taken back by a person. Null `since` keeps no date, so
 * it says how things are and nothing about an incident that is over (ADR 0073).
 */
const holding =
  (past: boolean) =>
  (since: number | null, until: number | null = null): Holds =>
  (at) =>
    (since === null ? !past : since <= at) && (until === null || (past && until > at));

export function readImpactRelations(db: DatabaseSync, past: boolean) {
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
  const held = holding(past);
  const edges: ImpactEdge[] = [];
  const add = (
    child: string | null,
    parent: string | null,
    relation: ImpactEdge['relation'],
    holds: Holds,
    undated = false,
  ) => {
    if (child && parent) edges.push({ child, parent, relation, holds, undated });
  };

  for (const row of store.select().from(serviceDependencies).all())
    add(monitorKey(row.serviceId), monitorKey(row.dependsOnId), 'depends-on', held(row.createdAt));

  const primaries = new Map<string, { monitorId: number; since: number | null; holds: Holds }>();
  for (const row of store.select().from(inventoryMonitorLinks).all()) {
    const key = keyOf(row.assetId);
    if (!key) continue;
    if (row.isPrimary)
      primaries.set(key, {
        monitorId: row.monitorId,
        since: row.primarySince,
        holds: held(row.primarySince),
      });
    add(monitorKey(row.monitorId), key, 'linked-to', held(row.linkedAt), row.linkedAt === null);
  }
  const indicator = (key: string, at: number): Indicator | undefined => {
    const primary = primaries.get(key);
    if (!primary?.holds(at)) return undefined;
    return { monitorId: primary.monitorId, undated: primary.since === null };
  };

  for (const row of store.select().from(inventoryDevices).all())
    if (row.hostId !== null)
      add(keyOf(row.assetId), keyOf(row.hostId), 'runs-on', held(row.hostSince ?? row.updatedAt));

  const links = store.select().from(inventoryTopologyLinks).all();
  const identified = new Map<number, Holds[]>();
  for (const row of links)
    if (row.accessPointKey !== null)
      identified.set(row.assetId, [
        ...(identified.get(row.assetId) ?? []),
        held(row.createdAt, row.endedAt),
      ]);
  const isAccessPoint = (assetId: number, at: number) =>
    identified.get(assetId)?.some((holds) => holds(at)) ?? false;
  for (const { assetId, peerAssetId, medium, createdAt, endedAt } of links) {
    if (peerAssetId === null) continue;
    const linked = held(createdAt, endedAt);
    if (medium === 'virtual') add(keyOf(assetId), keyOf(peerAssetId), 'runs-on', linked);
    else if (medium === 'wireless')
      // A wireless link has a direction only when one end is known to be the access point.
      for (const [client, point] of [
        [assetId, peerAssetId],
        [peerAssetId, assetId],
      ] as const)
        add(
          keyOf(client),
          keyOf(point),
          'wireless',
          (at) => linked(at) && isAccessPoint(point, at) && !isAccessPoint(client, at),
        );
  }
  return { edges, equipment, indicator };
}
