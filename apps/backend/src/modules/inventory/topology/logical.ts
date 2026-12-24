/**
 * Which segment each record belongs to: VLANs and subnets of the address plan, the addresses a
 * person recorded, links a person added, and the subnet a source's address falls in, which is
 * worked out and never taken as confirmed.
 */
import type { DatabaseSync } from 'node:sqlite';
import { eq, isNotNull, isNull, and } from 'drizzle-orm';
import type { TopologyLink } from '@homora/contracts';
import {
  inventoryAddresses,
  inventoryNetworks,
  inventorySubnets,
  inventoryVlans,
  syncDatabase,
} from '@homora/db';
import { cidrContains, parseCidr, parseIp } from '@homora/shared';
import type { DeviceSummaryRow, HeldSighting } from '../devices/index.js';
import { assetNode, bare, markLink, type Assets, type Graph } from './graph.js';
import type { LinkRow } from './links.js';

const subnetNodeId = (id: number) => `subnet:${id}`;
const vlanNodeId = (id: number) => `vlan:${id}`;

/** Puts every VLAN and subnet on the graph, and returns the subnets with their ranges. */
function segments(graph: Graph, db: DatabaseSync) {
  const store = syncDatabase(db);
  const networks = new Map(
    store
      .select()
      .from(inventoryNetworks)
      .all()
      .map((row) => [row.id, row.name]),
  );
  for (const vlan of store.select().from(inventoryVlans).all())
    graph.node(vlanNodeId(vlan.id), () => ({
      ...bare,
      kind: 'vlan',
      name: vlan.name,
      uid: vlan.uid,
      detail: `VLAN ${vlan.tag} · ${networks.get(vlan.networkId)!}`,
    }));
  return store
    .select()
    .from(inventorySubnets)
    .all()
    .map((subnet) => {
      graph.node(subnetNodeId(subnet.id), () => ({
        ...bare,
        kind: 'subnet',
        name: subnet.name,
        uid: subnet.uid,
        detail: `${subnet.cidr} · ${networks.get(subnet.networkId)!}`,
      }));
      if (subnet.vlanId !== null)
        graph.link({
          id: `vlan-of:${subnet.id}`,
          from: subnetNodeId(subnet.id),
          to: vlanNodeId(subnet.vlanId),
          kind: 'part-of',
          origin: 'address-plan',
          confirmation: 'confirmed',
          since: subnet.updatedAt,
        });
      return { id: subnet.id, networkId: subnet.networkId, range: parseCidr(subnet.cidr)! };
    });
}
type Subnet = ReturnType<typeof segments>[number];

const recordedAddresses = (db: DatabaseSync) =>
  syncDatabase(db)
    .select({
      id: inventoryAddresses.id,
      assetId: inventoryAddresses.assetId,
      subnetId: inventoryAddresses.subnetId,
      address: inventoryAddresses.address,
      updatedAt: inventoryAddresses.updatedAt,
    })
    .from(inventoryAddresses)
    .innerJoin(inventorySubnets, eq(inventorySubnets.id, inventoryAddresses.subnetId))
    .where(and(isNull(inventoryAddresses.releasedAt), isNotNull(inventoryAddresses.assetId)))
    .all();

/**
 * The subnets an address could be in. A source that names no address context is matched against
 * all of them, and an address that fits more than one is placed in none.
 */
function fitting(subnets: readonly Subnet[], networkId: number | null, address: string) {
  const ip = parseIp(address);
  if (!ip) return [];
  return subnets.filter(
    (subnet) =>
      (networkId === null || subnet.networkId === networkId) && cidrContains(subnet.range, ip),
  );
}

export function logicalView(
  graph: Graph,
  db: DatabaseSync,
  assets: Assets,
  summaries: readonly DeviceSummaryRow[],
  rows: readonly LinkRow[],
  networkOf: (sightingId: number) => number | null,
) {
  const devices = new Map(summaries.map((item) => [item.assetId, item]));
  const node = (id: number) => assetNode(graph, assets, devices, id);
  for (const item of summaries) node(item.assetId);
  const subnets = segments(graph, db);
  /** Which subnets a person put each record in, and the links that say so. */
  const declared = new Map<number, Map<number, TopologyLink[]>>();
  const declare = (assetId: number, subnetId: number) => {
    const held = declared.get(assetId) ?? new Map<number, TopologyLink[]>();
    declared.set(assetId, held);
    held.set(subnetId, [...(held.get(subnetId) ?? []), graph.links.at(-1)!]);
  };

  for (const row of recordedAddresses(db)) {
    const from = node(row.assetId!);
    if (!from) continue;
    graph.link({
      id: `address:${row.id}`,
      from: from.id,
      to: subnetNodeId(row.subnetId),
      kind: 'address',
      origin: 'address-plan',
      confirmation: 'confirmed',
      since: row.updatedAt,
      label: row.address,
    });
    declare(row.assetId!, row.subnetId);
  }
  for (const row of rows) {
    if (row.subnetId === null && row.vlanId === null) continue;
    const from = node(row.assetId);
    if (!from) continue;
    graph.link({
      id: `manual:${row.id}`,
      from: from.id,
      to: row.subnetId === null ? vlanNodeId(row.vlanId!) : subnetNodeId(row.subnetId),
      kind: 'member',
      origin: 'manual-link',
      confirmation: 'confirmed',
      since: row.createdAt,
      label: row.label,
      linkId: row.id,
    });
    if (row.subnetId !== null) declare(row.assetId, row.subnetId);
  }

  let ambiguous = 0;
  const networkOfSubnet = new Map(subnets.map((subnet) => [subnet.id, subnet.networkId]));
  for (const { assetId, sightings } of summaries) {
    const from = node(assetId);
    if (!from) continue;
    const observed: { link: TopologyLink; subnet: Subnet }[] = [];
    for (const item of sightings.filter((held) => speaks(held))) {
      const found = fitting(subnets, networkOf(item.id), item.address!);
      if (found.length > 1) ambiguous += 1;
      if (found.length !== 1) continue;
      const subnet = found[0]!;
      // The plan already says this very address is here; the source adds nothing new.
      if (
        declared
          .get(assetId)
          ?.get(subnet.id)
          ?.some((link) => link.label === item.address)
      )
        continue;
      graph.link({
        id: `sighting:${item.id}`,
        from: from.id,
        to: subnetNodeId(subnet.id),
        kind: 'address',
        origin: 'source',
        confirmation: 'derived',
        source: item.source,
        since: item.firstSeenAt,
        seenAt: item.lastSeenAt,
        validUntil: item.validUntil,
        stale: item.status === 'expired',
        label: item.address!,
      });
      observed.push({ link: graph.links.at(-1)!, subnet });
    }
    judge(observed, declared.get(assetId), networkOfSubnet);
  }
  return ambiguous;
}

/** A sighting with an address, from a source that may still speak. */
const speaks = (item: HeldSighting) =>
  item.address !== null && (item.status === 'current' || item.status === 'expired');

/**
 * Within one address context, a current address outside every subnet the person put the record in
 * differs from the record, and two sources placing it apart disagree.
 */
function judge(
  observed: readonly { link: TopologyLink; subnet: Subnet }[],
  declared: ReadonlyMap<number, TopologyLink[]> | undefined,
  networkOfSubnet: ReadonlyMap<number, number>,
) {
  const current = observed.filter(({ link }) => !link.stale);
  for (const { link, subnet } of current) {
    const apart = current.filter(
      (other) =>
        other.subnet.networkId === subnet.networkId &&
        other.subnet.id !== subnet.id &&
        other.link.source!.connectionId !== link.source!.connectionId,
    );
    if (apart.length > 0) markLink(link, 'sources-disagree');
    const recorded = [...(declared ?? [])].filter(
      ([id]) => networkOfSubnet.get(id) === subnet.networkId,
    );
    if (recorded.length === 0 || recorded.some(([id]) => id === subnet.id)) continue;
    markLink(link, 'differs-from-record');
    for (const [, links] of recorded)
      for (const item of links) markLink(item, 'differs-from-record');
  }
}
