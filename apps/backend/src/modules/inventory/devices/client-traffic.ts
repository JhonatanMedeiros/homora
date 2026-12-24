/**
 * Traffic per client, from the counters a consented source gives beside each one. A difference is
 * stored only between two readings of the same association inside one window. Every row hangs from
 * a sighting, so whatever removes the sighting removes it.
 */
import type { DatabaseSync } from 'node:sqlite';
import { and, eq, inArray, isNull, lt, sql } from 'drizzle-orm';
import {
  inventoryDeviceSightings,
  inventoryDeviceSources,
  networkClientCounters,
  networkClientTraffic,
  syncDatabase,
} from '@homora/db';
import { startedSince, type NetworkClientsReading } from '@homora/integrations/backend';
import { DEVICE_LIMITS, TRAFFIC_LIMITS } from '@homora/shared';
import { atomically } from '../../../core/atomically.js';

const sightings = inventoryDeviceSightings;
const sources = inventoryDeviceSources;
const counters = networkClientCounters;
const traffic = networkClientTraffic;

const BUCKET_MS = TRAFFIC_LIMITS.clientBucketSeconds * 1000;
const MAX_GAP_MS = TRAFFIC_LIMITS.maxGapSeconds * 1000;

type Counted = NonNullable<NetworkClientsReading['clients'][number]['traffic']>;
type Held = typeof counters.$inferSelect;

/** Bytes between two readings, or null when they do not measure one unbroken association. */
function difference(held: Held, next: Counted, observedAt: number) {
  const elapsed = observedAt - held.observedAt;
  if (elapsed > MAX_GAP_MS) return null;
  // Without the connected time on both, a reconnection between them would go unnoticed.
  if (held.connectedSeconds === null || next.connectedSeconds === null) return null;
  if (startedSince(next.connectedSeconds, held.connectedSeconds, elapsed)) return null;
  const downloadBytes = next.downloadBytes - held.downloadBytes;
  const uploadBytes = next.uploadBytes - held.uploadBytes;
  return downloadBytes < 0 || uploadBytes < 0
    ? null
    : { downloadBytes, uploadBytes, coveredMs: elapsed };
}

/** Called after the sightings of the same reading were stored, under the same consent. */
export function recordClientTraffic(
  db: DatabaseSync,
  connectionId: number,
  generation: number,
  observedAt: number,
  clients: NetworkClientsReading['clients'],
) {
  atomically(db, () => {
    const store = syncDatabase(db);
    const policy = store.select().from(sources).where(eq(sources.connectionId, connectionId)).get();
    if (!policy?.individual || policy.generation !== generation) return;
    const open = new Map(
      store
        .select({ id: sightings.id, externalId: sightings.externalId })
        .from(sightings)
        .where(and(eq(sightings.connectionId, connectionId), isNull(sightings.endedAt)))
        .all()
        .map((row) => [row.externalId, row.id]),
    );
    for (const client of clients) {
      const sightingId = open.get(client.id);
      if (sightingId === undefined || !client.online || !client.traffic) continue;
      const held = store.select().from(counters).where(eq(counters.sightingId, sightingId)).get();
      // A repeated or late reading changes nothing.
      if (held && observedAt <= held.observedAt) continue;
      const values = { observedAt, ...client.traffic };
      store
        .insert(counters)
        .values({ sightingId, ...values })
        .onConflictDoUpdate({ target: counters.sightingId, set: values })
        .run();
      const delta = held && difference(held, client.traffic, observedAt);
      if (!delta) continue;
      store
        .insert(traffic)
        .values({ sightingId, startAt: Math.floor(observedAt / BUCKET_MS) * BUCKET_MS, ...delta })
        .onConflictDoUpdate({
          target: [traffic.sightingId, traffic.startAt],
          set: {
            downloadBytes: sql`${traffic.downloadBytes} + ${delta.downloadBytes}`,
            uploadBytes: sql`${traffic.uploadBytes} + ${delta.uploadBytes}`,
            coveredMs: sql`${traffic.coveredMs} + ${delta.coveredMs}`,
          },
        })
        .run();
    }
  });
}

/** Identifiable traffic is kept no longer than the rest of the identifiable history. */
export function purgeClientTraffic(db: DatabaseSync, now = Date.now()) {
  const limit = now - DEVICE_LIMITS.historyMs;
  const store = syncDatabase(db);
  store.delete(traffic).where(lt(traffic.startAt, limit)).run();
  store.delete(counters).where(lt(counters.observedAt, limit)).run();
}

/** With the consent gone, or the connection changed, nothing counted from it is kept. */
export function eraseClientTraffic(db: DatabaseSync, connectionId?: number) {
  const store = syncDatabase(db);
  for (const table of [traffic, counters])
    store
      .delete(table)
      .where(
        connectionId === undefined
          ? undefined
          : inArray(
              table.sightingId,
              store
                .select({ id: sightings.id })
                .from(sightings)
                .where(eq(sightings.connectionId, connectionId)),
            ),
      )
      .run();
}
