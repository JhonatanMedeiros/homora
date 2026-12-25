/**
 * Archiving or retiring a record frees what it physically holds: its rack units, its addresses and,
 * for an installed part, its place in the device. Parts installed in it stay. Restoring offers back
 * only what is still free; nothing reassigned since is reclaimed. Archiving also ends its topology
 * links and unlinks its source readings, which a person links again; a retired record stays listed
 * with both.
 */
import type { DatabaseSync } from 'node:sqlite';
import { and, desc, eq, isNotNull, isNull } from 'drizzle-orm';
import type {
  RestoreInput,
  RestorePreview,
  RetireInput,
  RetirementPreview,
} from '@homora/contracts';
import {
  inventoryAddresses,
  inventoryAssets,
  inventoryInstallations,
  inventoryPlacements,
  inventoryRacks,
  syncDatabase,
} from '@homora/db';
import { atomically } from '../../../core/atomically.js';
import { getAsset, resumeOn, stopOn } from '../assets/index.js';
import { InventoryError } from '../errors.js';
import {
  activeInstallation,
  closeInstallation,
  insertInstallation,
  slotTaken,
} from './installations.js';
import { assetRow, requireVersion, type AssetRow } from '../lookups.js';
import { rackRange } from '../rack-space.js';
import { countRecordSightings, unlinkRecordSightings } from '../sighting-intervals.js';
import { countRecordLinks, endRecordLinks } from '../topology-intervals.js';

const places = inventoryPlacements;
const addresses = inventoryAddresses;

/** The rack units held now, or with `releasedAt`, the ones given up at that moment. */
function rackSpots(db: DatabaseSync, assetId: number, releasedAt?: number) {
  return syncDatabase(db)
    .select({
      id: places.id,
      rackId: places.rackId,
      name: inventoryRacks.name,
      startU: places.startU,
      heightU: places.heightU,
    })
    .from(places)
    .innerJoin(inventoryRacks, eq(inventoryRacks.id, places.rackId))
    .where(
      and(
        eq(places.assetId, assetId),
        releasedAt === undefined ? isNull(places.releasedAt) : eq(places.releasedAt, releasedAt),
      ),
    )
    .all();
}

function heldAddresses(db: DatabaseSync, assetId: number, releasedAt?: number) {
  return syncDatabase(db)
    .select()
    .from(addresses)
    .where(
      and(
        eq(addresses.assetId, assetId),
        releasedAt === undefined
          ? isNull(addresses.releasedAt)
          : eq(addresses.releasedAt, releasedAt),
      ),
    )
    .all();
}

export function retirementPreview(db: DatabaseSync, uid: string): RetirementPreview {
  const row = assetRow(db, uid);
  const parts = syncDatabase(db)
    .select({ name: inventoryAssets.name })
    .from(inventoryInstallations)
    .innerJoin(inventoryAssets, eq(inventoryAssets.id, inventoryInstallations.componentId))
    .where(and(eq(inventoryInstallations.hostId, row.id), isNull(inventoryInstallations.removedOn)))
    .all();
  const [rack] = rackSpots(db, row.id);
  return {
    installedIn: getAsset(db, uid).installedIn,
    rack: rack ? { name: rack.name, startU: rack.startU, heightU: rack.heightU } : null,
    addresses: heldAddresses(db, row.id).map((address) => address.address),
    parts: parts.map((part) => part.name),
    topologyLinks: countRecordLinks(db, row.id),
    sourceReadings: countRecordSightings(db, row.id),
  };
}

export function retireAsset(db: DatabaseSync, uid: string, input: RetireInput) {
  return atomically(db, () => {
    const store = syncDatabase(db);
    const row = assetRow(db, uid);
    requireVersion(row.version, input.version);
    if (row.archivedAt !== null) throw new InventoryError('inventory-archived');
    if (input.mode === 'retire' && row.lifecycle === 'retired')
      throw new InventoryError('inventory-invalid');
    const now = Date.now();
    stopOn(db, row, input.on, now);
    const installed = activeInstallation(db, row.id);
    if (installed) {
      if (input.on < installed.installedOn) throw new InventoryError('inventory-date-order');
      closeInstallation(db, installed.id, input.on);
    }
    store
      .update(places)
      .set({ releasedAt: now })
      .where(and(eq(places.assetId, row.id), isNull(places.releasedAt)))
      .run();
    store
      .update(addresses)
      .set({ releasedAt: now })
      .where(and(eq(addresses.assetId, row.id), isNull(addresses.releasedAt)))
      .run();
    if (input.mode === 'archive') {
      endRecordLinks(db, row.id, now);
      unlinkRecordSightings(db, row.id, now);
    }
    store
      .update(inventoryAssets)
      .set({
        ...(input.mode === 'archive' ? { archivedAt: now } : { lifecycle: 'retired' as const }),
        endedOn: row.endedOn ?? input.on,
        version: row.version + 1,
        updatedAt: now,
      })
      .where(eq(inventoryAssets.id, row.id))
      .run();
    return getAsset(db, uid);
  });
}

/** The moment of the latest release, which is what archiving or retiring gave up. */
function latestRelease(db: DatabaseSync, assetId: number) {
  const store = syncDatabase(db);
  const latest = (table: typeof places | typeof addresses) =>
    store
      .select({ at: table.releasedAt })
      .from(table)
      .where(and(eq(table.assetId, assetId), isNotNull(table.releasedAt)))
      .orderBy(desc(table.releasedAt))
      .get()?.at ?? 0;
  return Math.max(latest(places), latest(addresses));
}

function addressFree(db: DatabaseSync, row: { networkId: number; addressKey: string }) {
  return !syncDatabase(db)
    .select({ id: addresses.id })
    .from(addresses)
    .where(
      and(
        eq(addresses.networkId, row.networkId),
        eq(addresses.addressKey, row.addressKey),
        isNull(addresses.releasedAt),
      ),
    )
    .get();
}

/** The device a part was taken out of when it was archived or retired. */
function formerHost(db: DatabaseSync, row: AssetRow) {
  const last = syncDatabase(db)
    .select()
    .from(inventoryInstallations)
    .where(eq(inventoryInstallations.componentId, row.id))
    .orderBy(desc(inventoryInstallations.id))
    .get();
  if (!last?.hostId || !last.removedOn || last.removedOn !== row.endedOn) return null;
  const host = syncDatabase(db)
    .select()
    .from(inventoryAssets)
    .where(eq(inventoryAssets.id, last.hostId))
    .get();
  return host ? { host, slot: last.slot } : null;
}

/** What restoring could take back, with the stored rows the choices refer to. */
function reclaimable(db: DatabaseSync, row: AssetRow) {
  if (row.archivedAt === null && row.lifecycle !== 'retired')
    throw new InventoryError('inventory-invalid');
  const at = latestRelease(db, row.id);
  const rack = rackSpots(db, row.id).length === 0 ? rackSpots(db, row.id, at)[0] : undefined;
  return {
    rack: rack ? { ...rack, free: rackRange(db, rack.rackId, rack, row.id) === 'free' } : undefined,
    addresses: heldAddresses(db, row.id, at).map((address) => ({
      row: address,
      free: addressFree(db, address),
    })),
    host: formerHost(db, row),
  };
}

const hostFree = (
  db: DatabaseSync,
  row: AssetRow,
  former: NonNullable<ReturnType<typeof formerHost>>,
) =>
  former.host.archivedAt === null &&
  former.host.lifecycle !== 'retired' &&
  !slotTaken(db, former.host.id, former.slot, row.id);

export function restorePreview(db: DatabaseSync, uid: string): RestorePreview {
  const row = assetRow(db, uid);
  const found = reclaimable(db, row);
  return {
    rack: found.rack
      ? {
          name: found.rack.name,
          startU: found.rack.startU,
          heightU: found.rack.heightU,
          free: found.rack.free,
        }
      : null,
    addresses: found.addresses.map(({ row: address, free }) => ({
      uid: address.uid,
      address: address.address,
      free,
    })),
    host: found.host
      ? {
          name: found.host.host.name,
          slot: found.host.slot,
          free: hostFree(db, row, found.host),
        }
      : null,
  };
}

const conflict = () => new InventoryError('inventory-restore-conflict');

export function restoreAsset(db: DatabaseSync, uid: string, input: RestoreInput) {
  return atomically(db, () => {
    const store = syncDatabase(db);
    const row = assetRow(db, uid);
    requireVersion(row.version, input.version);
    const found = reclaimable(db, row);
    resumeOn(db, row.id, input.on);
    if (input.rack) {
      if (!found.rack?.free) throw conflict();
      store.update(places).set({ releasedAt: null }).where(eq(places.id, found.rack.id)).run();
    }
    for (const wanted of input.addresses) {
      const address = found.addresses.find((item) => item.row.uid === wanted);
      if (!address?.free) throw conflict();
      store
        .update(addresses)
        .set({ releasedAt: null, version: address.row.version + 1 })
        .where(eq(addresses.id, address.row.id))
        .run();
    }
    if (input.host) {
      if (!found.host || !hostFree(db, row, found.host)) throw conflict();
      insertInstallation(db, row, found.host.host, {
        slot: found.host.slot,
        note: '',
        on: input.on,
      });
    }
    store
      .update(inventoryAssets)
      .set({
        archivedAt: null,
        endedOn: null,
        lifecycle: row.lifecycle === 'retired' ? 'active' : row.lifecycle,
        version: row.version + 1,
        updatedAt: Date.now(),
      })
      .where(eq(inventoryAssets.id, row.id))
      .run();
    return getAsset(db, uid);
  });
}
