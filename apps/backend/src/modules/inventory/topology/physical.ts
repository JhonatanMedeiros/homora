/**
 * What is joined to what: links a person recorded (where the internet enters included), the host of
 * a device, and the access point a consented source currently puts a wireless client on. Nothing here is inferred from an address,
 * a name or an absence.
 */
import type { DatabaseSync } from 'node:sqlite';
import { and, isNotNull, isNull } from 'drizzle-orm';
import type { TopologyLink, TopologyNode } from '@homora/contracts';
import { inventoryDeviceSightings, inventoryDeviceSources, syncDatabase } from '@homora/db';
import type { AccessPointState, TopologyNodeStatus } from '@homora/shared';
import {
  collectionView,
  latestDeviceRates,
  readSightings,
  type DeviceSummaryRow,
  type HeldSighting,
} from '../devices/index.js';
import {
  assetNode,
  assetNodeId,
  bare,
  INTERNET_NODE_ID,
  markLink,
  type Assets,
  type Graph,
} from './graph.js';
import type { LinkRow } from './links.js';

const apStatus: Record<AccessPointState, TopologyNodeStatus> = {
  connected: 'online',
  disconnected: 'offline',
  pending: 'unknown',
  'heartbeat-missed': 'unknown',
  isolated: 'unknown',
  unknown: 'unknown',
};

const apKey = (connectionId: number, key: string) => `${connectionId}:${key}`;

type Reported = {
  connectionId: number;
  key: string;
  name: string;
  status: TopologyNodeStatus;
  unregistered: number;
};

/** A sighting that says which access point, from a source that may still speak. */
const onAccessPoint = (item: HeldSighting) =>
  item.accessPointKey !== null &&
  item.presence &&
  item.linkType === 'wifi' &&
  (item.status === 'current' || item.status === 'expired');

/** Every access point the consented sources report, and how many unclaimed clients each has. */
function reportedAccessPoints(db: DatabaseSync, now: number) {
  const found = new Map<string, Reported>();
  const consented = syncDatabase(db)
    .select()
    .from(inventoryDeviceSources)
    .all()
    .filter((row) => row.individual);
  for (const { connectionId, collection } of consented) {
    const view = collectionView(collection, now);
    for (const point of view?.reading?.accessPoints ?? [])
      found.set(apKey(connectionId, point.id), {
        connectionId,
        key: point.id,
        name: point.name,
        status: view!.current ? apStatus[point.state] : 'stale',
        unregistered: 0,
      });
  }
  // One only a client names, such as past the reading's own list. Ended intervals say nothing
  // about now, so they are not even read.
  const open = and(
    isNull(inventoryDeviceSightings.endedAt),
    isNotNull(inventoryDeviceSightings.accessPointKey),
  );
  for (const item of readSightings(db, now, open)) {
    if (!onAccessPoint(item)) continue;
    const id = apKey(item.source.connectionId, item.accessPointKey!);
    const held = found.get(id) ?? {
      connectionId: item.source.connectionId,
      key: item.accessPointKey!,
      name: item.accessPoint ?? item.accessPointKey!,
      status: 'unknown' as const,
      unregistered: 0,
    };
    if (item.assetId === null && item.status === 'current') held.unregistered += 1;
    found.set(id, held);
  }
  return found;
}

/** Puts each reported access point on the graph, as the record a person said it is if any. */
function placeAccessPoints(
  graph: Graph,
  db: DatabaseSync,
  assets: Assets,
  devices: ReadonlyMap<number, DeviceSummaryRow>,
  rows: readonly LinkRow[],
  now: number,
) {
  const identified = new Map(
    rows.flatMap((row) =>
      row.accessPointKey === null ? [] : [[apKey(row.connectionId!, row.accessPointKey), row]],
    ),
  );
  const places = new Map<string, TopologyNode>();
  for (const [id, point] of reportedAccessPoints(db, now)) {
    const row = identified.get(id);
    const accessPoint = { connectionId: point.connectionId, key: point.key, name: point.name };
    const known = row && assetNode(graph, assets, devices, row.assetId);
    const node =
      known ??
      graph.node(`ap:${id}`, () => ({
        ...bare,
        kind: 'access-point',
        name: point.name,
        status: point.status,
        accessPoints: [],
      }));
    node.accessPoints.push({ ...accessPoint, linkId: known ? row.id : null });
    node.unregistered += point.unregistered;
    places.set(id, node);
  }
  return places;
}

export function physicalView(
  graph: Graph,
  db: DatabaseSync,
  assets: Assets,
  summaries: readonly DeviceSummaryRow[],
  rows: readonly LinkRow[],
  now: number,
) {
  const devices = new Map(summaries.map((item) => [item.assetId, item]));
  const node = (id: number) => assetNode(graph, assets, devices, id);
  for (const item of summaries) node(item.assetId);
  const places = placeAccessPoints(graph, db, assets, devices, rows, now);

  const internet = () =>
    graph.node(INTERNET_NODE_ID, () => ({
      ...bare,
      accessPoints: [],
      kind: 'internet',
      name: 'Internet',
    }));
  for (const row of rows) {
    if (row.peerAssetId === null && !row.internet) continue;
    const from = node(row.assetId);
    const to = from && (row.internet ? internet() : node(row.peerAssetId!));
    if (from && to)
      graph.link({
        id: `manual:${row.id}`,
        from: from.id,
        to: to.id,
        kind: row.internet ? 'internet' : row.medium!,
        origin: 'manual-link',
        confirmation: 'confirmed',
        since: row.createdAt,
        label: row.label,
        linkId: row.id,
      });
  }
  for (const { assetId, hostId, profileSince } of summaries) {
    if (hostId === null) continue;
    const from = node(assetId);
    const to = node(hostId);
    if (from && to)
      graph.link({
        id: `host:${assetId}`,
        from: from.id,
        to: to.id,
        kind: 'runs-on',
        origin: 'device-host',
        confirmation: 'confirmed',
        since: profileSince,
      });
  }
  for (const { assetId, sightings } of summaries) {
    const from = node(assetId);
    if (!from) continue;
    for (const item of sightings.filter((held) => onAccessPoint(held))) {
      const to = places.get(apKey(item.source.connectionId, item.accessPointKey!));
      if (!to || to.id === from.id) continue;
      graph.link({
        id: `sighting:${item.id}`,
        from: from.id,
        to: to.id,
        kind: 'wireless',
        origin: 'source',
        confirmation: 'observed',
        source: item.source,
        reportedSince: item.firstSeenAt,
        seenAt: item.lastSeenAt,
        validUntil: item.validUntil,
        stale: item.status === 'expired',
        band: item.band,
        signalDbm: item.signalDbm,
        signalPercent: item.signalPercent,
      });
    }
  }
  markDisagreements(graph);
  measureLinks(graph, db, summaries, now);
}

/** The links a device's own traffic can cross; a virtual machine's goes through its host. */
const CARRIES = new Set<TopologyLink['kind']>(['cable', 'wireless', 'other']);

/**
 * Puts each device's counters on its link, only where nothing else could be carrying them: it has
 * one physical neighbour, is not an access point and is not where the internet enters. Anything
 * that forwards for others moves more than its own counters say, and adding theirs up would mix
 * local traffic into a figure nobody measured.
 */
function measureLinks(
  graph: Graph,
  db: DatabaseSync,
  summaries: readonly DeviceSummaryRow[],
  now: number,
) {
  const touching = new Map<string, TopologyLink[]>();
  const gateways = new Set<string>();
  for (const link of graph.links) {
    if (link.kind === 'internet') gateways.add(link.from);
    if (!CARRIES.has(link.kind)) continue;
    for (const end of [link.from, link.to]) {
      const list = touching.get(end);
      if (list) list.push(link);
      else touching.set(end, [link]);
    }
  }
  if (touching.size === 0) return;
  const rates = latestDeviceRates(db, now);
  for (const { assetId } of summaries) {
    const rate = rates.get(assetId);
    const id = assetNodeId(assetId);
    const links = touching.get(id);
    if (!rate || !links || gateways.has(id) || graph.nodes.get(id)!.accessPoints.length > 0)
      continue;
    const neighbours = new Set(links.map((link) => (link.from === id ? link.to : link.from)));
    if (neighbours.size !== 1) continue;
    // A reported link says more than a recorded one about where the bytes were counted.
    const carrier =
      links.find((link) => link.origin === 'source' && !link.stale) ??
      links.find((link) => !link.stale);
    if (carrier) carrier.traffic = { node: id, ...rate };
  }
}

/**
 * A wireless client has one access point at a time, so two current answers disagree. A cable and
 * an observed wireless link do not: a machine may have both.
 */
function markDisagreements(graph: Graph) {
  const byFrom = new Map<string, TopologyLink[]>();
  for (const link of graph.links) {
    const list = byFrom.get(link.from);
    if (list) list.push(link);
    else byFrom.set(link.from, [link]);
  }
  for (const list of byFrom.values()) {
    const seen = list.filter((link) => link.origin === 'source' && !link.stale);
    if (new Set(seen.map((link) => link.to)).size > 1)
      for (const link of seen) markLink(link, 'sources-disagree');
    const recorded = list.filter(
      (link) =>
        link.origin === 'manual-link' &&
        link.kind === 'wireless' &&
        (graph.nodes.get(link.to)?.accessPoints.length ?? 0) > 0,
    );
    for (const link of recorded) {
      const others = seen.filter((other) => other.to !== link.to);
      if (others.length === 0) continue;
      markLink(link, 'differs-from-record');
      for (const other of others) markLink(other, 'differs-from-record');
    }
  }
}
