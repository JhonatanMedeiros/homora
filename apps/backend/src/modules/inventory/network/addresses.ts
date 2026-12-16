/** Recorded reservations and assignments. Nothing here probes or configures a network. */
import type { DatabaseSync } from 'node:sqlite';
import { and, eq, isNull, ne } from 'drizzle-orm';
import type { AddressInput, InventoryAddress } from '@homora/contracts';
import { inventoryAddresses, syncDatabase } from '@homora/db';
import {
  cidrContains,
  formatIp,
  INVENTORY_LIMITS,
  ipKey,
  isReservedAddress,
  parseIp,
} from '@homora/shared';
import { atomically } from '../../../core/atomically.js';
import { InventoryError } from '../errors.js';
import { addressViews } from './ipam-views.js';
import { assetRow, newUid, requireRoom, requireVersion } from '../lookups.js';
import { cidrOf, subnetRow } from './subnets.js';

const addresses = inventoryAddresses;

export function addressRow(db: DatabaseSync, uid: string) {
  const row = syncDatabase(db).select().from(addresses).where(eq(addresses.uid, uid)).get();
  if (!row) throw new InventoryError('inventory-not-found');
  return row;
}

const view = (db: DatabaseSync, uid: string) =>
  addressViews(db, false).find((address) => address.uid === uid)!;

function assetId(db: DatabaseSync, uid: string | null) {
  if (!uid) return null;
  const asset = assetRow(db, uid);
  if (asset.archivedAt !== null || asset.lifecycle === 'retired')
    throw new InventoryError('inventory-archived');
  return asset.id;
}

/** The checked columns: normalized, inside its subnet and unused in its network. */
function columns(db: DatabaseSync, input: AddressInput, ownId = 0) {
  const subnet = subnetRow(db, input.subnetUid);
  const cidr = cidrOf(subnet);
  const ip = parseIp(input.address);
  if (!ip) throw new InventoryError('inventory-invalid-address');
  if (!cidrContains(cidr, ip)) throw new InventoryError('inventory-outside-subnet');
  if (isReservedAddress(cidr, ip)) throw new InventoryError('inventory-invalid-address');
  const key = ipKey(ip);
  const taken = syncDatabase(db)
    .select({ id: addresses.id })
    .from(addresses)
    .where(
      and(
        eq(addresses.networkId, subnet.networkId),
        eq(addresses.addressKey, key),
        isNull(addresses.releasedAt),
        ne(addresses.id, ownId),
      ),
    )
    .get();
  if (taken) throw new InventoryError('inventory-address-conflict');
  return {
    networkId: subnet.networkId,
    subnetId: subnet.id,
    address: formatIp(ip),
    addressKey: key,
    assetId: assetId(db, input.assetUid),
    status: input.status,
    label: input.label,
    note: input.note,
  };
}

export function createAddress(
  db: DatabaseSync,
  input: AddressInput,
  options: { uid?: string; now?: number } = {},
): InventoryAddress {
  return atomically(db, () => {
    requireRoom(db, addresses, INVENTORY_LIMITS.addresses);
    const uid = options.uid ?? newUid();
    const now = options.now ?? Date.now();
    syncDatabase(db)
      .insert(addresses)
      .values({ ...columns(db, input), uid, createdAt: now, updatedAt: now })
      .run();
    return view(db, uid);
  });
}

export function updateAddress(
  db: DatabaseSync,
  uid: string,
  input: AddressInput & { version: number },
) {
  return atomically(db, () => {
    const row = addressRow(db, uid);
    requireVersion(row.version, input.version);
    if (row.releasedAt !== null) throw new InventoryError('inventory-conflict');
    syncDatabase(db)
      .update(addresses)
      .set({ ...columns(db, input, row.id), version: row.version + 1, updatedAt: Date.now() })
      .where(eq(addresses.id, row.id))
      .run();
    return view(db, uid);
  });
}

export function releaseAddress(db: DatabaseSync, uid: string, version: number) {
  atomically(db, () => {
    const row = addressRow(db, uid);
    requireVersion(row.version, version);
    if (row.releasedAt !== null) return;
    syncDatabase(db)
      .update(addresses)
      .set({ releasedAt: Date.now(), version: row.version + 1, updatedAt: Date.now() })
      .where(eq(addresses.id, row.id))
      .run();
  });
}

export function listAddresses(
  db: DatabaseSync,
  query: { q?: string; asset?: string; released?: 'true' | 'false' },
) {
  const wanted = query.q?.trim().toLocaleLowerCase('en');
  const found = addressViews(db, query.released === 'true').filter(
    (item) =>
      (!query.asset || item.asset?.uid === query.asset) &&
      (!wanted ||
        [item.address, item.label, item.asset?.name ?? '', item.subnet.name, item.network.name]
          .join('\u0000')
          .toLocaleLowerCase('en')
          .includes(wanted)),
  );
  return { addresses: found.slice(0, 200), total: found.length };
}
