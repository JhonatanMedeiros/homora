/**
 * Registering and editing a network device. The record is inventory equipment, so its name, notes
 * and monitor links are written where the inventory keeps them.
 */
import type { DatabaseSync } from 'node:sqlite';
import { eq } from 'drizzle-orm';
import {
  assetInputSchema,
  type DeviceProfileInput,
  type NetworkDeviceInput,
} from '@homora/contracts';
import {
  inventoryAssets,
  inventoryDeviceSightings,
  inventoryDevices,
  syncDatabase,
} from '@homora/db';
import { atomically } from '../../../core/atomically.js';
import { insertAsset } from '../assets/index.js';
import { deleteAsset, deletionImpact } from '../deletion.js';
import { InventoryError } from '../errors.js';
import { restartComparisonFor } from '../network-comparison.js';
import { assetRow, requireVersion, type AssetRow } from '../lookups.js';

const devices = inventoryDevices;

export const deviceProfile = (db: DatabaseSync, assetId: number) =>
  syncDatabase(db).select().from(devices).where(eq(devices.assetId, assetId)).get();

/** The host is other equipment a person picked, and never leads back to the device itself. */
function hostIdOf(db: DatabaseSync, uid: string | null, assetId: number) {
  if (!uid) return null;
  const host = assetRow(db, uid);
  // A host archived since it was recorded may stay: saving the device again is not choosing it.
  if (host.archivedAt !== null && deviceProfile(db, assetId)?.hostId !== host.id)
    throw new InventoryError('inventory-archived');
  if (host.kind !== 'equipment') throw new InventoryError('inventory-category-kind');
  const seen = new Set<number>();
  for (
    let next: number | null | undefined = host.id;
    next && !seen.has(next);
    next = deviceProfile(db, next)?.hostId
  ) {
    if (next === assetId) throw new InventoryError('inventory-invalid');
    seen.add(next);
  }
  return host.id;
}

/** Editing anything else does not move the device: an unchanged host keeps its date. */
function hostSince(before: ReturnType<typeof deviceProfile>, hostId: number | null, now: number) {
  if (hostId === null) return null;
  // Before dates were kept, the last edit is the latest moment the host can have been set.
  return before?.hostId === hostId ? (before.hostSince ?? before.updatedAt) : now;
}

export function writeProfile(
  db: DatabaseSync,
  assetId: number,
  input: DeviceProfileInput,
  options: { origin: 'device' | 'equipment'; now?: number },
) {
  const now = options.now ?? Date.now();
  const hostId = hostIdOf(db, input.hostUid, assetId);
  const values = {
    icon: input.icon,
    tags: JSON.stringify([...new Set(input.tags)]),
    linkType: input.linkType,
    macs: JSON.stringify([...new Set(input.macs)]),
    // Left out, the stored one stays.
    ...(input.deviceType === undefined ? {} : { deviceType: input.deviceType }),
    hostId,
    hostSince: hostSince(deviceProfile(db, assetId), hostId, now),
    updatedAt: now,
  };
  syncDatabase(db)
    .insert(devices)
    .values({ ...values, assetId, origin: options.origin, createdAt: now })
    // Where the record came from is decided once, so an edit cannot expose it to agents.
    .onConflictDoUpdate({ target: devices.assetId, set: values })
    .run();
}

const profileOf = ({ icon, tags, linkType, deviceType, macs, hostUid }: NetworkDeviceInput) => ({
  icon,
  tags,
  linkType,
  deviceType,
  macs,
  hostUid,
});

export function createDevice(db: DatabaseSync, input: NetworkDeviceInput, categoryUid: string) {
  return atomically(db, () => {
    const { id, uid } = insertAsset(
      db,
      assetInputSchema.parse({ name: input.name, notes: input.notes, categoryUid }),
    );
    const asset = assetRow(db, uid);
    if (asset.kind !== 'equipment') throw new InventoryError('inventory-category-kind');
    writeProfile(db, id, profileOf(input), { origin: 'device' });
    return uid;
  });
}

function editable(db: DatabaseSync, uid: string): AssetRow {
  const row = assetRow(db, uid);
  if (row.archivedAt !== null) throw new InventoryError('inventory-archived');
  if (row.kind !== 'equipment') throw new InventoryError('inventory-category-kind');
  return row;
}

export function adoptDevice(db: DatabaseSync, uid: string, input: DeviceProfileInput) {
  return atomically(db, () => {
    const row = editable(db, uid);
    if (deviceProfile(db, row.id)) throw new InventoryError('inventory-conflict');
    writeProfile(db, row.id, input, { origin: 'equipment' });
    return uid;
  });
}

export function updateDevice(
  db: DatabaseSync,
  uid: string,
  input: NetworkDeviceInput & { version: number },
) {
  return atomically(db, () => {
    const row = editable(db, uid);
    requireVersion(row.version, input.version);
    if (!deviceProfile(db, row.id)) throw new InventoryError('inventory-not-found');
    writeProfile(db, row.id, profileOf(input), { origin: 'equipment' });
    syncDatabase(db)
      .update(inventoryAssets)
      .set({
        name: input.name,
        notes: input.notes,
        version: row.version + 1,
        updatedAt: Date.now(),
      })
      .where(eq(inventoryAssets.id, row.id))
      .run();
    return uid;
  });
}

/** Deletes what sources said about one record, including what links them to it. */
export function eraseDeviceHistory(db: DatabaseSync, uid: string) {
  const row = assetRow(db, uid);
  restartComparisonFor(db, row.id);
  syncDatabase(db)
    .delete(inventoryDeviceSightings)
    .where(eq(inventoryDeviceSightings.assetId, row.id))
    .run();
}

/**
 * A device registered here goes entirely, so its name never turns into an ordinary record that
 * agents can read. Equipment that was already in the inventory only loses its network profile.
 * Services and probes are kept either way.
 */
export function removeDevice(db: DatabaseSync, uid: string) {
  atomically(db, () => {
    const row = assetRow(db, uid);
    const profile = deviceProfile(db, row.id);
    if (!profile) throw new InventoryError('inventory-not-found');
    eraseDeviceHistory(db, uid);
    if (profile.origin === 'device') deleteAsset(db, uid, deletionImpact(db, uid).fingerprint);
    else syncDatabase(db).delete(devices).where(eq(devices.assetId, row.id)).run();
  });
}
