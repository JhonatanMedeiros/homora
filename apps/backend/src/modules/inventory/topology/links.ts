/**
 * Topology links a person records. Each is an interval: ending one keeps what held until then,
 * and a new one never changes it.
 */
import type { DatabaseSync } from 'node:sqlite';
import { and, count, desc, eq, isNotNull, isNull, or } from 'drizzle-orm';
import type { TopologyLinkInput } from '@homora/contracts';
import {
  integrationInstances,
  inventoryDeviceSightings,
  inventoryDeviceSources,
  inventorySubnets,
  inventoryTopologyLinks,
  inventoryVlans,
  syncDatabase,
} from '@homora/db';
import { TOPOLOGY_LIMITS } from '@homora/shared';
import { atomically } from '../../../core/atomically.js';
import { collectionView, readSightings } from '../devices/index.js';
import { InventoryError } from '../errors.js';
import { assetRow } from '../lookups.js';

const links = inventoryTopologyLinks;
export type LinkRow = typeof links.$inferSelect;

/** Only equipment in use takes part; a part is wherever its host is. */
function endpoint(db: DatabaseSync, uid: string) {
  const row = assetRow(db, uid);
  if (row.kind !== 'equipment' || row.archivedAt !== null)
    throw new InventoryError('inventory-invalid');
  return row;
}

function segmentId(db: DatabaseSync, type: 'subnet' | 'vlan', uid: string) {
  const table = type === 'subnet' ? inventorySubnets : inventoryVlans;
  const found = syncDatabase(db)
    .select({ id: table.id })
    .from(table)
    .where(eq(table.uid, uid))
    .get();
  if (!found) throw new InventoryError('inventory-not-found');
  return found.id;
}

/** Only an access point a consented source has reported can be said to be a record. */
function requireReported(db: DatabaseSync, connectionId: number, key: string, now: number) {
  const policy = syncDatabase(db)
    .select({ collection: inventoryDeviceSources.collection })
    .from(inventoryDeviceSources)
    .innerJoin(
      integrationInstances,
      eq(integrationInstances.id, inventoryDeviceSources.connectionId),
    )
    .where(
      and(
        eq(inventoryDeviceSources.connectionId, connectionId),
        eq(inventoryDeviceSources.individual, true),
      ),
    )
    .get();
  if (!policy) throw new InventoryError('inventory-invalid');
  const sighted = readSightings(db, now, isNull(inventoryDeviceSightings.endedAt)).some(
    (item) =>
      item.source.connectionId === connectionId &&
      item.accessPointKey === key &&
      (item.status === 'current' || item.status === 'expired'),
  );
  if (!sighted && !reportedAccessPoints(policy.collection).some((point) => point.id === key))
    throw new InventoryError('inventory-invalid');
}

/** The access points of the last reading kept beside the consent. */
export function reportedAccessPoints(collection: string | null) {
  return collectionView(collection, 0)?.reading?.accessPoints ?? [];
}

/** How the two records, or the record and the segment, are named in the table. */
function target(db: DatabaseSync, input: TopologyLinkInput, assetId: number, now: number) {
  const to = input.to;
  if (to.type === 'device') {
    const peer = endpoint(db, to.uid);
    if (peer.id === assetId) throw new InventoryError('inventory-invalid');
    return {
      values: { peerAssetId: peer.id, medium: to.medium },
      // The same two records joined either way round are one link.
      same: or(
        and(eq(links.assetId, assetId), eq(links.peerAssetId, peer.id)),
        and(eq(links.assetId, peer.id), eq(links.peerAssetId, assetId)),
      ),
    };
  }
  if (to.type === 'access-point') {
    requireReported(db, to.connectionId, to.key, now);
    return {
      values: { connectionId: to.connectionId, accessPointKey: to.key },
      same: and(eq(links.connectionId, to.connectionId), eq(links.accessPointKey, to.key)),
    };
  }
  const id = segmentId(db, to.type, to.uid);
  const column = to.type === 'subnet' ? links.subnetId : links.vlanId;
  return {
    values: to.type === 'subnet' ? { subnetId: id } : { vlanId: id },
    same: and(eq(links.assetId, assetId), eq(column, id)),
  };
}

/** Whether such a link is or ever was recorded. An import adds only what was never here. */
export function hasTopologyLink(db: DatabaseSync, input: TopologyLinkInput, now = Date.now()) {
  const from = endpoint(db, input.fromUid);
  const { same } = target(db, input, from.id, now);
  return syncDatabase(db).select({ id: links.id }).from(links).where(same).get() !== undefined;
}

/** The oldest ended links go once more are kept than the history holds. */
function trimEnded(db: DatabaseSync) {
  const store = syncDatabase(db);
  const extra = store
    .select({ id: links.id })
    .from(links)
    .where(isNotNull(links.endedAt))
    .orderBy(desc(links.endedAt), desc(links.id))
    // SQLite takes an offset only after a limit.
    .limit(Number.MAX_SAFE_INTEGER)
    .offset(TOPOLOGY_LIMITS.endedKept)
    .all();
  for (const { id } of extra) store.delete(links).where(eq(links.id, id)).run();
}

export function createTopologyLink(db: DatabaseSync, input: TopologyLinkInput, now = Date.now()) {
  return atomically(db, () => {
    const store = syncDatabase(db);
    const from = endpoint(db, input.fromUid);
    const { values, same } = target(db, input, from.id, now);
    if (
      store
        .select({ id: links.id })
        .from(links)
        .where(and(same, isNull(links.endedAt)))
        .get()
    )
      throw new InventoryError('inventory-conflict');
    const open = store.select({ n: count() }).from(links).where(isNull(links.endedAt)).get();
    if ((open?.n ?? 0) >= TOPOLOGY_LIMITS.links) throw new InventoryError('inventory-limit');
    const [row] = store
      .insert(links)
      .values({ assetId: from.id, ...values, label: input.label, createdAt: now })
      .returning({ id: links.id })
      .all();
    return row!.id;
  });
}

function linkRow(db: DatabaseSync, id: number) {
  const row = syncDatabase(db).select().from(links).where(eq(links.id, id)).get();
  if (!row) throw new InventoryError('inventory-not-found');
  return row;
}

export function endTopologyLink(db: DatabaseSync, id: number, now = Date.now()) {
  atomically(db, () => {
    const row = linkRow(db, id);
    if (row.endedAt !== null) throw new InventoryError('inventory-conflict');
    syncDatabase(db)
      .update(links)
      // A clock set back never makes an interval end before it began.
      .set({ endedAt: Math.max(now, row.createdAt) })
      .where(eq(links.id, id))
      .run();
    trimEnded(db);
  });
}

export function removeTopologyLink(db: DatabaseSync, id: number) {
  linkRow(db, id);
  syncDatabase(db).delete(links).where(eq(links.id, id)).run();
}

/**
 * An edited connection may point somewhere else, so which record its access points are is no
 * longer known. What held until now stays in the history.
 */
export function endAccessPointLinks(db: DatabaseSync, connectionId: number, now = Date.now()) {
  syncDatabase(db)
    .update(links)
    .set({ endedAt: now })
    .where(and(eq(links.connectionId, connectionId), isNull(links.endedAt)))
    .run();
}
