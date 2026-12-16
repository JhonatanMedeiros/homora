/** Address contexts and their VLANs. Addresses must be unique inside one, not between two. */
import type { DatabaseSync } from 'node:sqlite';
import { and, count, eq, ne } from 'drizzle-orm';
import type { NetworkInput, VlanInput } from '@homora/contracts';
import { inventoryNetworks, inventorySubnets, inventoryVlans, syncDatabase } from '@homora/db';
import { INVENTORY_LIMITS } from '@homora/shared';
import { atomically } from '../../../core/atomically.js';
import { InventoryError } from '../errors.js';
import { newUid, requireRoom, requireVersion } from '../lookups.js';

const networks = inventoryNetworks;
const vlans = inventoryVlans;

export function networkRow(db: DatabaseSync, uid: string) {
  const row = syncDatabase(db).select().from(networks).where(eq(networks.uid, uid)).get();
  if (!row) throw new InventoryError('inventory-not-found');
  return row;
}

export function vlanRow(db: DatabaseSync, uid: string) {
  const row = syncDatabase(db).select().from(vlans).where(eq(vlans.uid, uid)).get();
  if (!row) throw new InventoryError('inventory-not-found');
  return row;
}

function requireFreeName(db: DatabaseSync, name: string, ownId?: number) {
  const wanted = name.toLocaleLowerCase('en');
  const clash = syncDatabase(db)
    .select()
    .from(networks)
    .all()
    .some((row) => row.id !== ownId && row.name.toLocaleLowerCase('en') === wanted);
  if (clash) throw new InventoryError('inventory-duplicate-name');
}

export function createNetwork(
  db: DatabaseSync,
  input: NetworkInput,
  options: { uid?: string; now?: number } = {},
) {
  atomically(db, () => {
    requireRoom(db, networks, INVENTORY_LIMITS.networks);
    requireFreeName(db, input.name);
    const now = options.now ?? Date.now();
    syncDatabase(db)
      .insert(networks)
      .values({ ...input, uid: options.uid ?? newUid(), createdAt: now, updatedAt: now })
      .run();
  });
}

export function updateNetwork(
  db: DatabaseSync,
  uid: string,
  input: NetworkInput & { version: number },
) {
  atomically(db, () => {
    const row = networkRow(db, uid);
    requireVersion(row.version, input.version);
    requireFreeName(db, input.name, row.id);
    syncDatabase(db)
      .update(networks)
      .set({ name: input.name, note: input.note, version: row.version + 1, updatedAt: Date.now() })
      .where(eq(networks.id, row.id))
      .run();
  });
}

export function removeNetwork(db: DatabaseSync, uid: string) {
  atomically(db, () => {
    const row = networkRow(db, uid);
    const held = syncDatabase(db)
      .select({ n: count() })
      .from(inventorySubnets)
      .where(eq(inventorySubnets.networkId, row.id))
      .get();
    if (held?.n) throw new InventoryError('inventory-network-not-empty');
    syncDatabase(db).delete(networks).where(eq(networks.id, row.id)).run();
  });
}

function requireFreeTag(db: DatabaseSync, networkId: number, tag: number, ownId = 0) {
  const clash = syncDatabase(db)
    .select({ id: vlans.id })
    .from(vlans)
    .where(and(eq(vlans.networkId, networkId), eq(vlans.tag, tag), ne(vlans.id, ownId)))
    .get();
  if (clash) throw new InventoryError('inventory-duplicate-name');
}

export function createVlan(
  db: DatabaseSync,
  networkUid: string,
  input: VlanInput,
  options: { uid?: string; now?: number } = {},
) {
  atomically(db, () => {
    requireRoom(db, vlans, INVENTORY_LIMITS.vlans);
    const network = networkRow(db, networkUid);
    requireFreeTag(db, network.id, input.tag);
    const now = options.now ?? Date.now();
    syncDatabase(db)
      .insert(vlans)
      .values({
        ...input,
        uid: options.uid ?? newUid(),
        networkId: network.id,
        createdAt: now,
        updatedAt: now,
      })
      .run();
  });
}

export function updateVlan(db: DatabaseSync, uid: string, input: VlanInput & { version: number }) {
  atomically(db, () => {
    const row = vlanRow(db, uid);
    requireVersion(row.version, input.version);
    requireFreeTag(db, row.networkId, input.tag, row.id);
    syncDatabase(db)
      .update(vlans)
      .set({
        tag: input.tag,
        name: input.name,
        note: input.note,
        version: row.version + 1,
        updatedAt: Date.now(),
      })
      .where(eq(vlans.id, row.id))
      .run();
  });
}

/** Subnets of a removed VLAN stay, without it. */
export function removeVlan(db: DatabaseSync, uid: string) {
  const row = vlanRow(db, uid);
  syncDatabase(db).delete(vlans).where(eq(vlans.id, row.id)).run();
}
