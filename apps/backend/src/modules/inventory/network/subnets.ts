import type { DatabaseSync } from 'node:sqlite';
import { and, count, eq, isNull, ne } from 'drizzle-orm';
import type { SubnetInput } from '@homora/contracts';
import { inventoryAddresses, inventorySubnets, syncDatabase } from '@homora/db';
import {
  cidrContains,
  cidrsOverlap,
  formatCidr,
  formatIp,
  INVENTORY_LIMITS,
  ipFromKey,
  isReservedAddress,
  parseCidr,
  parseIp,
  type Cidr,
} from '@homora/shared';
import { atomically } from '../../../core/atomically.js';
import { InventoryError } from '../errors.js';
import { newUid, requireRoom, requireVersion } from '../lookups.js';
import { networkRow, vlanRow } from './networks.js';

const subnets = inventorySubnets;

export function subnetRow(db: DatabaseSync, uid: string) {
  const row = syncDatabase(db).select().from(subnets).where(eq(subnets.uid, uid)).get();
  if (!row) throw new InventoryError('inventory-not-found');
  return row;
}

/** The stored text was validated on the way in. */
export const cidrOf = (row: { cidr: string }) => parseCidr(row.cidr)!;

function addressRows(db: DatabaseSync, subnetId: number) {
  return syncDatabase(db)
    .select()
    .from(inventoryAddresses)
    .where(and(eq(inventoryAddresses.subnetId, subnetId), isNull(inventoryAddresses.releasedAt)))
    .all();
}

function gatewayOf(input: SubnetInput, cidr: Cidr) {
  if (!input.gateway) return null;
  const ip = parseIp(input.gateway);
  if (!ip) throw new InventoryError('inventory-invalid-address');
  if (!cidrContains(cidr, ip) || isReservedAddress(cidr, ip))
    throw new InventoryError('inventory-outside-subnet');
  return formatIp(ip);
}

/** The checked columns of a subnet inside `networkId`, apart from itself when it is being edited. */
function columns(db: DatabaseSync, networkId: number, input: SubnetInput, ownId = 0) {
  const cidr = parseCidr(input.cidr);
  if (!cidr) throw new InventoryError('inventory-invalid-address');
  const overlapping = syncDatabase(db)
    .select()
    .from(subnets)
    .where(and(eq(subnets.networkId, networkId), ne(subnets.id, ownId)))
    .all()
    .some((other) => cidrsOverlap(cidr, cidrOf(other)));
  if (overlapping) throw new InventoryError('inventory-subnet-overlap');
  const vlan = input.vlanUid ? vlanRow(db, input.vlanUid) : null;
  if (vlan && vlan.networkId !== networkId) throw new InventoryError('inventory-invalid-target');
  return {
    name: input.name,
    cidr: formatCidr(cidr),
    gateway: gatewayOf(input, cidr),
    vlanId: vlan?.id ?? null,
    note: input.note,
  };
}

export function createSubnet(
  db: DatabaseSync,
  networkUid: string,
  input: SubnetInput,
  options: { uid?: string; now?: number } = {},
) {
  atomically(db, () => {
    requireRoom(db, subnets, INVENTORY_LIMITS.subnets);
    const network = networkRow(db, networkUid);
    const now = options.now ?? Date.now();
    syncDatabase(db)
      .insert(subnets)
      .values({
        ...columns(db, network.id, input),
        uid: options.uid ?? newUid(),
        networkId: network.id,
        createdAt: now,
        updatedAt: now,
      })
      .run();
  });
}

export function updateSubnet(
  db: DatabaseSync,
  uid: string,
  input: SubnetInput & { version: number },
) {
  atomically(db, () => {
    const row = subnetRow(db, uid);
    requireVersion(row.version, input.version);
    const values = columns(db, row.networkId, input, row.id);
    const cidr = parseCidr(values.cidr)!;
    // Recorded addresses must still belong after the range changes.
    const stranded = addressRows(db, row.id).some((address) => {
      const ip = ipFromKey(address.addressKey);
      return !cidrContains(cidr, ip) || isReservedAddress(cidr, ip);
    });
    if (stranded) throw new InventoryError('inventory-outside-subnet');
    syncDatabase(db)
      .update(subnets)
      .set({ ...values, version: row.version + 1, updatedAt: Date.now() })
      .where(eq(subnets.id, row.id))
      .run();
  });
}

/** A subnet with addresses in use is kept; released history goes with it. */
export function removeSubnet(db: DatabaseSync, uid: string) {
  atomically(db, () => {
    const row = subnetRow(db, uid);
    const held = syncDatabase(db)
      .select({ n: count() })
      .from(inventoryAddresses)
      .where(and(eq(inventoryAddresses.subnetId, row.id), isNull(inventoryAddresses.releasedAt)))
      .get();
    if (held?.n) throw new InventoryError('inventory-network-not-empty');
    syncDatabase(db).delete(subnets).where(eq(subnets.id, row.id)).run();
  });
}
