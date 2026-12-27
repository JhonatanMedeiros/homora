/** The topology as it stands now. Nothing in it says anything about an earlier moment. */
import type { DatabaseSync } from 'node:sqlite';
import { desc, isNotNull, isNull } from 'drizzle-orm';
import type { DeviceSource, Topology, TopologyLink } from '@homora/contracts';
import {
  integrationInstances,
  inventoryAssets,
  inventorySubnets,
  inventoryTopologyLinks,
  inventoryVlans,
  syncDatabase,
} from '@homora/db';
import { TOPOLOGY_LIMITS, type TopologyView } from '@homora/shared';
import { listDeviceSources, summarizeDevices, type Collects } from '../devices/index.js';
import type { MonitorStates } from '../monitor-links.js';
import { cyclicEdges } from './cycles.js';
import { assetsInUse, createGraph } from './graph.js';
import { logicalView } from './logical.js';
import { physicalView } from './physical.js';
import { servicesView } from './services.js';

const links = inventoryTopologyLinks;

function stateOf(collection: DeviceSource['collection']) {
  if (collection === null) return 'waiting';
  if (collection.failure) return 'failed';
  return collection.current ? 'current' : 'stale';
}

function sourceStates(db: DatabaseSync, collects: Collects, now: number): Topology['sources'] {
  return listDeviceSources(db, collects, now).sources.map((source) => {
    const collection = source.collection;
    return {
      connectionId: source.connectionId,
      name: source.name,
      state: source.individual ? stateOf(collection) : 'off',
      partial: (collection?.reading?.gaps.length ?? 0) > 0,
      observedAt: collection?.reading?.observedAt ?? null,
    };
  });
}

type NamedTable =
  | typeof inventoryAssets
  | typeof inventorySubnets
  | typeof inventoryVlans
  | typeof integrationInstances;

/**
 * Manual links of this view that are over, newest first, with the names they join now. An
 * archived record is still named: its history has to stay in reach to be erased.
 */
function endedLinks(db: DatabaseSync, view: TopologyView): Topology['ended'] {
  if (view === 'services') return [];
  const store = syncDatabase(db);
  const names = (table: NamedTable) =>
    new Map(
      store
        .select({ id: table.id, name: table.name })
        .from(table)
        .all()
        .map((row) => [row.id, row.name]),
    );
  const assets = names(inventoryAssets);
  const subnets = names(inventorySubnets);
  const vlans = names(inventoryVlans);
  const connections = names(integrationInstances);
  const physical = view === 'physical';
  return store
    .select()
    .from(links)
    .where(isNotNull(links.endedAt))
    .orderBy(desc(links.endedAt), desc(links.id))
    .all()
    .flatMap((row) => {
      const identified = row.accessPointKey !== null;
      if ((row.peerAssetId !== null || identified || row.internet) !== physical) return [];
      const fromName = assets.get(row.assetId);
      // The access point's key may be a hardware address; the connection is enough to name it.
      const toName = row.internet
        ? 'Internet'
        : identified
          ? connections.get(row.connectionId!)
          : physical
            ? assets.get(row.peerAssetId!)
            : row.subnetId === null
              ? vlans.get(row.vlanId!)
              : subnets.get(row.subnetId);
      if (fromName === undefined || toName === undefined) return [];
      return [
        {
          linkId: row.id,
          fromName,
          toName,
          kind: row.internet
            ? ('internet' as const)
            : identified
              ? ('access-point' as const)
              : (row.medium ?? ('member' as const)),
          label: row.label,
          since: row.createdAt,
          until: row.endedAt!,
        },
      ];
    })
    .slice(0, TOPOLOGY_LIMITS.endedShown);
}

/** A record that runs on something that, in turn, runs on it. Cables may loop; hosting cannot. */
function markHostingLoops(all: readonly TopologyLink[]) {
  const hosting = all.filter((link) => link.kind === 'runs-on' || link.kind === 'virtual');
  for (const link of cyclicEdges(hosting)) link.conflicts.push('loop');
}

export function readTopology(
  db: DatabaseSync,
  states: MonitorStates,
  collects: Collects,
  view: TopologyView,
  now = Date.now(),
): Topology {
  // Reading the sources first also drops what passed its retention.
  const sources = view === 'services' ? [] : sourceStates(db, collects, now);
  const assets = assetsInUse(db);
  const summaries = summarizeDevices(db, states, now);
  const graph = createGraph();
  let ambiguousAddresses = 0;
  if (view === 'services') servicesView(graph, db, assets, summaries, states);
  else {
    const open = syncDatabase(db).select().from(links).where(isNull(links.endedAt)).all();
    if (view === 'physical') {
      physicalView(graph, db, assets, summaries, open, now);
      markHostingLoops(graph.links);
    } else ambiguousAddresses = logicalView(graph, db, assets, summaries, open);
  }
  return {
    view,
    generatedAt: now,
    nodes: [...graph.nodes.values()].sort((a, b) => a.name.localeCompare(b.name)),
    links: graph.links,
    ended: endedLinks(db, view),
    sources,
    ambiguousAddresses,
  };
}
