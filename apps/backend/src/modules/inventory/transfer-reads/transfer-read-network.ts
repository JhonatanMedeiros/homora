import type { DatabaseSync } from 'node:sqlite';
import type { InventorySection } from '@homora/contracts';
import {
  inventoryAddresses,
  inventoryNetworks,
  inventorySubnets,
  inventoryVlans,
  syncDatabase,
} from '@homora/db';
import { assetUids } from '../transfer-ids.js';

type Network = Pick<InventorySection, 'networks' | 'vlans' | 'subnets' | 'addresses'>;

const byId = <T extends { id: number; uid: string }>(rows: readonly T[]) =>
  new Map(rows.map((row) => [row.id, row.uid]));

export function readNetworks(db: DatabaseSync): Network {
  const store = syncDatabase(db);
  const uid = assetUids(db);
  const networks = store.select().from(inventoryNetworks).orderBy(inventoryNetworks.id).all();
  const vlans = store.select().from(inventoryVlans).orderBy(inventoryVlans.id).all();
  const subnets = store.select().from(inventorySubnets).orderBy(inventorySubnets.id).all();
  const [network, vlan, subnet] = [byId(networks), byId(vlans), byId(subnets)];
  return {
    networks: networks.map((row) => ({ uid: row.uid, name: row.name, note: row.note })),
    vlans: vlans.map((row) => ({
      uid: row.uid,
      networkUid: network.get(row.networkId)!,
      tag: row.tag,
      name: row.name,
      note: row.note,
    })),
    subnets: subnets.map((row) => ({
      uid: row.uid,
      networkUid: network.get(row.networkId)!,
      vlanUid: row.vlanId === null ? null : vlan.get(row.vlanId)!,
      name: row.name,
      cidr: row.cidr,
      gateway: row.gateway,
      note: row.note,
    })),
    addresses: store
      .select()
      .from(inventoryAddresses)
      .orderBy(inventoryAddresses.id)
      .all()
      .map((row) => ({
        uid: row.uid,
        subnetUid: subnet.get(row.subnetId)!,
        address: row.address,
        assetUid: row.assetId === null ? null : (uid.get(row.assetId) ?? null),
        status: row.status,
        label: row.label,
        note: row.note,
        released: row.releasedAt !== null,
      })),
  };
}
