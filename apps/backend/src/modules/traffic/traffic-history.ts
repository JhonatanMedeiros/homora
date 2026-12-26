/**
 * Interface traffic over time. A window between two samples is added at once to a bucket of every
 * size, so expiry only deletes and nothing has to be rolled up later.
 */
import type { DatabaseSync } from 'node:sqlite';
import { and, eq, gte, inArray, lt, lte, sql } from 'drizzle-orm';
import type { TrafficHistory, TrafficPoint } from '@homora/contracts';
import { networkTrafficBuckets, networkTrafficSources, syncDatabase } from '@homora/db';
import { compareNetworkCounters, type NetworkCountersSample } from '@homora/integrations/backend';
import {
  TRAFFIC_LIMITS,
  TRAFFIC_RETENTION,
  TRAFFIC_VIEWS,
  type TrafficPeriod,
  type TrafficSkip,
} from '@homora/shared';
import { atomically } from '../../core/atomically.js';
import { storedSample } from './traffic-sources.js';

const sources = networkTrafficSources;
const buckets = networkTrafficBuckets;
const MAX_GAP_MS = TRAFFIC_LIMITS.maxGapSeconds * 1000;
/** Rows one expiry step deletes before letting other work run. */
export const PURGE_BATCH = 5000;

const rank = (name: string) => (name.toLowerCase().startsWith('wan') ? 0 : 1);

/** The devices kept from a sample: the ones a WAN interface uses come first. */
function bounded(sample: NetworkCountersSample): {
  sample: NetworkCountersSample;
  truncated: boolean;
} {
  const allDevices = new Set(sample.interfaces.map((item) => item.device));
  const kept = new Set<string>();
  for (const item of Array.from(sample.interfaces).sort((a, b) => rank(a.name) - rank(b.name)))
    if (kept.size < TRAFFIC_LIMITS.devices) kept.add(item.device);
  return {
    sample: { ...sample, interfaces: sample.interfaces.filter((item) => kept.has(item.device)) },
    truncated: allDevices.size > kept.size,
  };
}

/**
 * Stores one sample of a recording connection. A repeated or slightly older one changes nothing; a
 * clock set back further than a window starts over.
 */
export function recordTrafficSample(
  db: DatabaseSync,
  connectionId: number,
  reading: NetworkCountersSample,
): 'stored' | 'disabled' | 'duplicate' {
  return atomically(db, () => {
    const store = syncDatabase(db);
    const source = store
      .select()
      .from(sources)
      .where(and(eq(sources.connectionId, connectionId), eq(sources.recording, true)))
      .get();
    if (!source) return 'disabled';
    const held = storedSample(source.sample);
    const before = held?.observedAt ?? null;
    if (
      before !== null &&
      reading.observedAt <= before &&
      before - reading.observedAt <= MAX_GAP_MS
    )
      return 'duplicate';
    const { sample, truncated } = bounded(reading);
    const skipped: Record<string, TrafficSkip> = {};
    if (held && before !== null)
      for (const delta of compareNetworkCounters(
        { ...held, observedAt: before },
        sample,
        MAX_GAP_MS,
      )) {
        if (delta.status === 'new') continue;
        if (delta.status !== 'ok') {
          skipped[delta.device] = delta.status;
          continue;
        }
        for (const { seconds } of TRAFFIC_RETENTION) {
          const size = seconds * 1000;
          store
            .insert(buckets)
            .values({
              connectionId,
              device: delta.device,
              resolution: seconds,
              startAt: Math.floor(sample.observedAt / size) * size,
              rxBytes: delta.rxBytes,
              txBytes: delta.txBytes,
              coveredMs: delta.windowMs,
            })
            .onConflictDoUpdate({
              target: [buckets.connectionId, buckets.resolution, buckets.device, buckets.startAt],
              set: {
                rxBytes: sql`${buckets.rxBytes} + ${delta.rxBytes}`,
                txBytes: sql`${buckets.txBytes} + ${delta.txBytes}`,
                coveredMs: sql`${buckets.coveredMs} + ${delta.windowMs}`,
              },
            })
            .run();
        }
      }
    store
      .update(sources)
      .set({
        sample: JSON.stringify({ ...sample, skipped, truncated }),
        attemptedAt: sample.observedAt,
        failure: null,
      })
      .where(eq(sources.connectionId, connectionId))
      .run();
    return 'stored';
  });
}

/** Deletes up to one batch of expired buckets; true when more are waiting. */
export function purgeTraffic(db: DatabaseSync, now = Date.now(), batch = PURGE_BATCH): boolean {
  const store = syncDatabase(db);
  const rowid = sql<number>`rowid`;
  let left = batch;
  for (const { seconds, keepMs } of TRAFFIC_RETENTION) {
    const expired = store
      .select({ rowid })
      .from(buckets)
      .where(and(eq(buckets.resolution, seconds), lt(buckets.startAt, now - keepMs)))
      .limit(left);
    left -= Number(store.delete(buckets).where(inArray(rowid, expired)).run().changes);
    if (left <= 0) return true;
  }
  return false;
}

/**
 * The points of a period, ending in the one that holds `now`. Points are aligned in UTC, so a time
 * zone only changes how they are labelled.
 */
export function trafficHistory(
  db: DatabaseSync,
  connectionId: number,
  device: string,
  period: TrafficPeriod,
  now = Date.now(),
): TrafficHistory {
  const view = TRAFFIC_VIEWS[period];
  const stepMs = view.stepSeconds * 1000;
  const length = view.spanMs / stepMs;
  const from = (Math.floor(now / stepMs) - length + 1) * stepMs;
  const points: TrafficPoint[] = Array.from({ length }, (_, index) => ({
    at: from + index * stepMs,
    rxBytes: null,
    txBytes: null,
    coveredMs: 0,
  }));
  const rows = syncDatabase(db)
    .select()
    .from(buckets)
    .where(
      and(
        eq(buckets.connectionId, connectionId),
        eq(buckets.resolution, view.bucketSeconds),
        eq(buckets.device, device),
        gte(buckets.startAt, from),
        lte(buckets.startAt, now),
      ),
    )
    .all();
  let rxBytes: number | null = null;
  let txBytes: number | null = null;
  let coveredMs = 0;
  for (const row of rows) {
    const point = points[Math.floor((row.startAt - from) / stepMs)]!;
    point.rxBytes = (point.rxBytes ?? 0) + row.rxBytes;
    point.txBytes = (point.txBytes ?? 0) + row.txBytes;
    point.coveredMs += row.coveredMs;
    rxBytes = (rxBytes ?? 0) + row.rxBytes;
    txBytes = (txBytes ?? 0) + row.txBytes;
    coveredMs += row.coveredMs;
  }
  return { period, from, to: now, stepMs, points, rxBytes, txBytes, coveredMs };
}
