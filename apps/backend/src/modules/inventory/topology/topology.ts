/** The topology as it stands now. Nothing in it says anything about an earlier moment. */
import type { DatabaseSync } from 'node:sqlite';
import { desc, isNotNull, isNull } from 'drizzle-orm';
import type { DeviceSource, Topology, TopologyLink } from '@homora/contracts';
import {
  inventoryDeviceSightings,
  inventorySubnets,
  inventoryTopologyLinks,
  inventoryVlans,
  syncDatabase,
} from '@homora/db';
import { TOPOLOGY_LIMITS, type TopologyView } from '@homora/shared';
import { listDeviceSources, summarizeDevices, type Collects } from '../devices/index.js';
import type { MonitorStates } from '../monitor-links.js';
import { cyclicEdges } from './cycles.js';
import { assetsInUse, createGraph, type Assets } from './graph.js';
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

/** Manual links of this view that are over, newest first, with the names they join now. */
function endedLinks(db: DatabaseSync, view: TopologyView, assets: Assets): Topology['ended'] {
  if (view === 'services') return [];
  const store = syncDatabase(db);
  const names = (table: typeof inventorySubnets | typeof inventoryVlans) =>
    new Map(
      store
        .select({ id: table.id, name: table.name })
        .from(table)
        .all()
        .map((row) => [row.id, row.name]),
    );
  const subnets = names(inventorySubnets);
  const vlans = names(inventoryVlans);
  return store
    .select()
    .from(links)
    .where(isNotNull(links.endedAt))
    .orderBy(desc(links.endedAt), desc(links.id))
    .all()
    .flatMap((row) => {
      const physical = view === 'physical';
      if ((row.peerAssetId !== null) !== physical || row.accessPointKey !== null) return [];
      const fromName = assets.get(row.assetId)?.name;
      const toName = physical
        ? assets.get(row.peerAssetId!)?.name
        : row.subnetId === null
          ? vlans.get(row.vlanId!)
          : subnets.get(row.subnetId);
      if (fromName === undefined || toName === undefined) return [];
      return [
        {
          linkId: row.id,
          fromName,
          toName,
          kind: row.medium ?? ('member' as const),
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
    } else {
      const networks = new Map(
        syncDatabase(db)
          .select({ id: inventoryDeviceSightings.id, network: inventoryDeviceSightings.networkId })
          .from(inventoryDeviceSightings)
          .where(isNull(inventoryDeviceSightings.endedAt))
          .all()
          .map((row) => [row.id, row.network]),
      );
      ambiguousAddresses = logicalView(
        graph,
        db,
        assets,
        summaries,
        open,
        (id) => networks.get(id) ?? null,
      );
    }
  }
  return {
    view,
    generatedAt: now,
    nodes: [...graph.nodes.values()].sort((a, b) => a.name.localeCompare(b.name)),
    links: graph.links,
    ended: endedLinks(db, view, assets),
    sources,
    ambiguousAddresses,
  };
}
