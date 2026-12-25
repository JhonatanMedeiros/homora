/** Who moved the most, one consented source at a time. Sources are never added together. */
import type { DatabaseSync } from 'node:sqlite';
import { and, eq, gte, sql } from 'drizzle-orm';
import type { Consumer, ConsumerSource, DeviceSource } from '@homora/contracts';
import {
  inventoryAssets,
  inventoryDevices,
  inventoryDeviceSightings,
  networkClientCounters,
  networkClientTraffic,
  syncDatabase,
} from '@homora/db';
import { TRAFFIC_LIMITS, TRAFFIC_VIEWS, type ConsumerPeriod } from '@homora/shared';
import { listDeviceSources, type Collects } from './device-sources.js';

const sightings = inventoryDeviceSightings;
const traffic = networkClientTraffic;
const counters = networkClientCounters;
const BUCKET_MS = TRAFFIC_LIMITS.clientBucketSeconds * 1000;

function reportsCounters(db: DatabaseSync, connectionId: number) {
  return (
    syncDatabase(db)
      .select({ id: counters.sightingId })
      .from(counters)
      .innerJoin(sightings, eq(sightings.id, counters.sightingId))
      .where(eq(sightings.connectionId, connectionId))
      .limit(1)
      .get() !== undefined
  );
}

/** One entry per client of the source, named by what was last seen of it. */
function measured(db: DatabaseSync, connectionId: number, from: number): Consumer[] {
  const rows = syncDatabase(db)
    .select({
      sightingId: sightings.id,
      externalId: sightings.externalId,
      lastSeenAt: sightings.lastSeenAt,
      hostname: sightings.hostname,
      mac: sightings.mac,
      deviceUid: inventoryAssets.uid,
      deviceName: inventoryAssets.name,
      deviceIcon: inventoryDevices.icon,
      deviceLink: inventoryDevices.linkType,
      downloadBytes: sql<number>`sum(${traffic.downloadBytes})`,
      uploadBytes: sql<number>`sum(${traffic.uploadBytes})`,
    })
    .from(traffic)
    .innerJoin(sightings, eq(sightings.id, traffic.sightingId))
    .leftJoin(inventoryAssets, eq(inventoryAssets.id, sightings.assetId))
    .leftJoin(inventoryDevices, eq(inventoryDevices.assetId, sightings.assetId))
    .where(and(eq(sightings.connectionId, connectionId), gte(traffic.startAt, from)))
    .groupBy(sightings.id)
    .all();
  const clients = new Map<string, Consumer>();
  // When the name shown for each client was last seen.
  const seenAt = new Map<string, number>();
  for (const row of rows) {
    const held = clients.get(row.externalId);
    const newest = !held || row.lastSeenAt >= seenAt.get(row.externalId)!;
    if (newest) seenAt.set(row.externalId, row.lastSeenAt);
    clients.set(row.externalId, {
      id: newest ? row.sightingId : held.id,
      hostname: newest ? row.hostname : held.hostname,
      mac: newest ? row.mac : held.mac,
      device: newest
        ? row.deviceUid && row.deviceName !== null
          ? {
              uid: row.deviceUid,
              name: row.deviceName,
              icon: row.deviceIcon ?? '',
              linkType: row.deviceLink ?? 'unknown',
            }
          : null
        : held.device,
      downloadBytes: (held?.downloadBytes ?? 0) + row.downloadBytes,
      uploadBytes: (held?.uploadBytes ?? 0) + row.uploadBytes,
    });
  }
  return Array.from(clients.values()).sort(
    (a, b) => b.downloadBytes + b.uploadBytes - (a.downloadBytes + a.uploadBytes),
  );
}

function consumersOf(db: DatabaseSync, source: DeviceSource, from: number): ConsumerSource {
  const base = {
    connectionId: source.connectionId,
    name: source.name,
    provider: source.provider,
    individual: source.individual,
    collects: source.collects,
    records: source.records,
    collection: source.collection,
  };
  if (!source.individual) return { ...base, state: 'off', clients: 0, items: [] };
  const items = measured(db, source.connectionId, from);
  const state =
    items.length > 0
      ? 'measured'
      : reportsCounters(db, source.connectionId) || !source.collection?.reading
        ? 'waiting'
        : 'unreported';
  return {
    ...base,
    state,
    clients: items.length,
    items: items.slice(0, TRAFFIC_LIMITS.consumers),
  };
}

export function listConsumers(
  db: DatabaseSync,
  collects: Collects,
  period: ConsumerPeriod,
  now = Date.now(),
): ConsumerSource[] {
  const from = (Math.floor(now / BUCKET_MS) + 1) * BUCKET_MS - TRAFFIC_VIEWS[period].spanMs;
  // Purges expired history first, like every read of the sources.
  return listDeviceSources(db, collects, now).sources.map((source) =>
    consumersOf(db, source, from),
  );
}
