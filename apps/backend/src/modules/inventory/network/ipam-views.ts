import type { DatabaseSync } from 'node:sqlite';
import { asc, eq, isNotNull, isNull } from 'drizzle-orm';
import type {
  InventoryAddress,
  InventoryNetwork,
  InventorySubnet,
  SubnetDetail,
} from '@homora/contracts';
import {
  inventoryAddresses,
  inventoryAssets,
  inventoryNetworks,
  inventorySubnets,
  inventoryVlans,
  syncDatabase,
} from '@homora/db';
import { cidrsOverlap, unrecordedRanges, usableSize } from '@homora/shared';
import { cidrOf, subnetRow } from './subnets.js';

/** Above this a percentage says nothing a person can use. */
const PERCENT_LIMIT = 1n << 20n;

function subnetViews(db: DatabaseSync) {
  const store = syncDatabase(db);
  const rows = store.select().from(inventorySubnets).all();
  const networks = new Map(
    store
      .select()
      .from(inventoryNetworks)
      .all()
      .map((row) => [row.id, row]),
  );
  const vlans = new Map(
    store
      .select()
      .from(inventoryVlans)
      .all()
      .map((row) => [row.id, row.uid]),
  );
  const recorded = new Map<number, number>();
  for (const row of store
    .select({ subnetId: inventoryAddresses.subnetId })
    .from(inventoryAddresses)
    .where(isNull(inventoryAddresses.releasedAt))
    .all())
    recorded.set(row.subnetId, (recorded.get(row.subnetId) ?? 0) + 1);
  const view = (row: (typeof rows)[number]): InventorySubnet => {
    const cidr = cidrOf(row);
    const usable = usableSize(cidr);
    const used = recorded.get(row.id) ?? 0;
    return {
      uid: row.uid,
      name: row.name,
      cidr: row.cidr,
      gateway: row.gateway,
      vlanUid: row.vlanId === null ? null : (vlans.get(row.vlanId) ?? null),
      note: row.note,
      recorded: used,
      usable: String(usable),
      percent: usable <= PERCENT_LIMIT ? Math.round((used / Number(usable)) * 1000) / 10 : null,
      alsoIn: rows
        .filter((other) => other.networkId !== row.networkId)
        .filter((other) => cidrsOverlap(cidr, cidrOf(other)))
        .map((other) => `${networks.get(other.networkId)!.name} · ${other.name}`),
      version: row.version,
    };
  };
  return { rows, networks, view };
}

export function listNetworks(db: DatabaseSync): InventoryNetwork[] {
  const { rows, networks, view } = subnetViews(db);
  const vlans = syncDatabase(db).select().from(inventoryVlans).orderBy(inventoryVlans.tag).all();
  return [...networks.values()]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((network) => ({
      uid: network.uid,
      name: network.name,
      note: network.note,
      version: network.version,
      vlans: vlans
        .filter((vlan) => vlan.networkId === network.id)
        .map((vlan) => ({
          uid: vlan.uid,
          tag: vlan.tag,
          name: vlan.name,
          note: vlan.note,
          version: vlan.version,
        })),
      subnets: rows
        .filter((row) => row.networkId === network.id)
        .sort((a, b) => a.cidr.localeCompare(b.cidr, 'en', { numeric: true }))
        .map((row) => view(row)),
    }));
}

export function addressViews(db: DatabaseSync, released: boolean): InventoryAddress[] {
  return syncDatabase(db)
    .select({
      row: inventoryAddresses,
      assetUid: inventoryAssets.uid,
      assetName: inventoryAssets.name,
      networkUid: inventoryNetworks.uid,
      networkName: inventoryNetworks.name,
      subnetUid: inventorySubnets.uid,
      subnetName: inventorySubnets.name,
    })
    .from(inventoryAddresses)
    .innerJoin(inventoryNetworks, eq(inventoryNetworks.id, inventoryAddresses.networkId))
    .innerJoin(inventorySubnets, eq(inventorySubnets.id, inventoryAddresses.subnetId))
    .leftJoin(inventoryAssets, eq(inventoryAssets.id, inventoryAddresses.assetId))
    .where(
      released ? isNotNull(inventoryAddresses.releasedAt) : isNull(inventoryAddresses.releasedAt),
    )
    .orderBy(asc(inventoryAddresses.addressKey), asc(inventoryNetworks.name))
    .all()
    .map((found) => ({
      uid: found.row.uid,
      address: found.row.address,
      status: found.row.status,
      label: found.row.label,
      note: found.row.note,
      asset: found.assetUid ? { uid: found.assetUid, name: found.assetName! } : null,
      network: { uid: found.networkUid, name: found.networkName },
      subnet: { uid: found.subnetUid, name: found.subnetName },
      releasedAt: found.row.releasedAt,
      version: found.row.version,
    }));
}

export function subnetDetail(db: DatabaseSync, uid: string): SubnetDetail {
  const row = subnetRow(db, uid);
  const { networks, view } = subnetViews(db);
  const network = networks.get(row.networkId)!;
  const held = addressViews(db, false).filter((address) => address.subnet.uid === uid);
  const keys = syncDatabase(db)
    .select({ key: inventoryAddresses.addressKey, releasedAt: inventoryAddresses.releasedAt })
    .from(inventoryAddresses)
    .where(eq(inventoryAddresses.subnetId, row.id))
    .orderBy(inventoryAddresses.addressKey)
    .all()
    .filter((address) => address.releasedAt === null)
    .map((address) => address.key);
  return {
    network: { uid: network.uid, name: network.name },
    subnet: view(row),
    addresses: held,
    unrecorded: unrecordedRanges(cidrOf(row), keys),
  };
}
