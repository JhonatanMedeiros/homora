/**
 * What the client counters measured for one record, from the five-minute blocks already kept for
 * consented sources. Sources count the same bytes at different points, so one source answers: the
 * one that measured latest.
 */
import type { DatabaseSync } from 'node:sqlite';
import { and, eq, gte, inArray } from 'drizzle-orm';
import type { DeviceUsage } from '@homora/contracts';
import {
  integrationInstances,
  inventoryDeviceSightings,
  networkClientTraffic,
  syncDatabase,
} from '@homora/db';
import { DEVICE_LIMITS, DEVICE_USAGE_POINTS, TRAFFIC_LIMITS } from '@homora/shared';

const sightings = inventoryDeviceSightings;
const traffic = networkClientTraffic;
const BUCKET_MS = TRAFFIC_LIMITS.clientBucketSeconds * 1000;

type Block = { downloadBytes: number; uploadBytes: number; coveredMs: number };
type Source = { connectionId: number; name: string; blocks: Map<number, Block> };

const bitsPerSecond = (bytes: number, coveredMs: number) => Math.round((bytes * 8_000) / coveredMs);

/** `current` is the start of the block being filled. */
function usageOf({ connectionId, name, blocks }: Source, current: number): DeviceUsage {
  const total = { downloadBytes: 0, uploadBytes: 0, coveredMs: 0 };
  for (const block of blocks.values()) {
    total.downloadBytes += block.downloadBytes;
    total.uploadBytes += block.uploadBytes;
    total.coveredMs += block.coveredMs;
  }
  // The block being filled may have nothing yet, so the one before it still counts as latest.
  const at = [current, current - BUCKET_MS].find(
    (start) => (blocks.get(start)?.coveredMs ?? 0) > 0,
  );
  const latest = at === undefined ? undefined : blocks.get(at)!;
  return {
    source: { connectionId, name },
    rate: latest
      ? {
          downloadBps: bitsPerSecond(latest.downloadBytes, latest.coveredMs),
          uploadBps: bitsPerSecond(latest.uploadBytes, latest.coveredMs),
          at: at!,
        }
      : null,
    hour: Array.from({ length: DEVICE_USAGE_POINTS }, (_, index) => {
      const block = blocks.get(current - (DEVICE_USAGE_POINTS - 1 - index) * BUCKET_MS);
      return block && block.coveredMs > 0
        ? bitsPerSecond(block.downloadBytes + block.uploadBytes, block.coveredMs)
        : null;
    }),
    dayDownloadBytes: total.downloadBytes,
    dayUploadBytes: total.uploadBytes,
    dayCoveredMs: Math.min(total.coveredMs, DEVICE_LIMITS.historyMs),
  };
}

const newest = (source: Source) => Math.max(...source.blocks.keys());

/** By asset id; a record no source counted has no entry. */
export function deviceUsage(
  db: DatabaseSync,
  assetIds: readonly number[],
  now: number,
): Map<number, DeviceUsage> {
  if (assetIds.length === 0) return new Map();
  const current = Math.floor(now / BUCKET_MS) * BUCKET_MS;
  const rows = syncDatabase(db)
    .select({
      assetId: sightings.assetId,
      connectionId: sightings.connectionId,
      name: integrationInstances.name,
      startAt: traffic.startAt,
      downloadBytes: traffic.downloadBytes,
      uploadBytes: traffic.uploadBytes,
      coveredMs: traffic.coveredMs,
    })
    .from(traffic)
    .innerJoin(sightings, eq(sightings.id, traffic.sightingId))
    .innerJoin(integrationInstances, eq(integrationInstances.id, sightings.connectionId))
    .where(
      and(
        inArray(sightings.assetId, [...assetIds]),
        gte(traffic.startAt, current + BUCKET_MS - DEVICE_LIMITS.historyMs),
      ),
    )
    .all();
  const found = new Map<number, Map<number, Source>>();
  for (const row of rows) {
    const sources = found.get(row.assetId!) ?? new Map<number, Source>();
    found.set(row.assetId!, sources);
    const source = sources.get(row.connectionId) ?? {
      connectionId: row.connectionId,
      name: row.name,
      blocks: new Map<number, Block>(),
    };
    sources.set(row.connectionId, source);
    // A record has several sightings of one source after a change of address or access point.
    const held = source.blocks.get(row.startAt);
    source.blocks.set(row.startAt, {
      downloadBytes: (held?.downloadBytes ?? 0) + row.downloadBytes,
      uploadBytes: (held?.uploadBytes ?? 0) + row.uploadBytes,
      coveredMs: (held?.coveredMs ?? 0) + row.coveredMs,
    });
  }
  return new Map(
    [...found].map(([assetId, sources]) => {
      const [chosen] = [...sources.values()].sort(
        (a, b) => newest(b) - newest(a) || a.connectionId - b.connectionId,
      );
      return [assetId, usageOf(chosen!, current)];
    }),
  );
}
