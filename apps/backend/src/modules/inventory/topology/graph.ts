/** The pieces the three views are assembled from: nodes added on demand, links between them. */
import type { DatabaseSync } from 'node:sqlite';
import type { TopologyLink, TopologyNode } from '@homora/contracts';
import { inventoryAssets, syncDatabase } from '@homora/db';
import { deviceTypes, type DeviceSummaryRow } from '../devices/index.js';

export function createGraph() {
  const nodes = new Map<string, TopologyNode>();
  const links: TopologyLink[] = [];
  return {
    nodes,
    links,
    node(id: string, make: () => Omit<TopologyNode, 'id'>) {
      let found = nodes.get(id);
      if (!found) {
        found = { id, ...make() };
        nodes.set(id, found);
      }
      return found;
    },
    link(
      link: Pick<TopologyLink, 'id' | 'from' | 'to' | 'kind' | 'origin' | 'confirmation'> &
        Partial<TopologyLink>,
    ) {
      links.push({
        source: null,
        since: null,
        reportedSince: null,
        seenAt: null,
        validUntil: null,
        stale: false,
        label: '',
        band: null,
        signalDbm: null,
        signalPercent: null,
        traffic: null,
        linkId: null,
        conflicts: [],
        ...link,
      });
    },
  };
}
export type Graph = ReturnType<typeof createGraph>;

export function markLink(link: TopologyLink, conflict: TopologyLink['conflicts'][number]) {
  if (!link.conflicts.includes(conflict)) link.conflicts.push(conflict);
}

export const bare = {
  detail: null,
  uid: null,
  serviceId: null,
  accessPoints: [],
  icon: '',
  deviceType: null,
  linkType: null,
  status: null,
  conflicts: [],
  unregistered: 0,
} satisfies Partial<TopologyNode>;

export const assetNodeId = (assetId: number) => `asset:${assetId}`;
export const INTERNET_NODE_ID = 'internet';

/** Records in use, by row id: an archived one takes no part in the topology. */
export function assetsInUse(db: DatabaseSync) {
  const types = deviceTypes(db);
  return new Map(
    syncDatabase(db)
      .select({
        id: inventoryAssets.id,
        uid: inventoryAssets.uid,
        name: inventoryAssets.name,
        kind: inventoryAssets.kind,
        archivedAt: inventoryAssets.archivedAt,
      })
      .from(inventoryAssets)
      .all()
      .flatMap((row) =>
        row.archivedAt === null && row.kind === 'equipment'
          ? [[row.id, { ...row, deviceType: types.get(row.id) ?? null }] as const]
          : [],
      ),
  );
}
export type Assets = ReturnType<typeof assetsInUse>;

/** The node of a record, as a network device when it is one; undefined when it is out of use. */
export function assetNode(
  graph: Graph,
  assets: Assets,
  devices: ReadonlyMap<number, DeviceSummaryRow>,
  assetId: number,
): TopologyNode | undefined {
  const asset = assets.get(assetId);
  if (!asset) return undefined;
  const device = devices.get(assetId)?.device;
  return graph.node(assetNodeId(assetId), () => ({
    ...bare,
    // Its own list: access points are added to it.
    accessPoints: [],
    kind: device ? 'device' : 'equipment',
    name: asset.name,
    uid: asset.uid,
    icon: device?.icon ?? '',
    deviceType: asset.deviceType,
    linkType: device?.linkType ?? null,
    status: device?.state ?? null,
    conflicts: device?.conflicts ?? [],
  }));
}
