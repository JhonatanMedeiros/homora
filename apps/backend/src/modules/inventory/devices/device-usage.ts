/**
 * What the client counters measured for one record, from the five-minute blocks already kept for
 * consented sources. Sources count the same bytes at different points, so one source answers: the
 * one that measured latest.
 */
import type { DatabaseSync } from 'node:sqlite';
import { and, eq, gte, inArray, isNotNull } from 'drizzle-orm';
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
/** By block and then by the source's own client. */
type Source = { connectionId: number; name: string; blocks: Map<number, Map<string, Block>> };

/**
 * Clients of one record measured in the same block, such as its cable and its Wi-Fi, ran side by
 * side: their rates add up and their time does not.
 */
function together(clients: Iterable<Block>) {
  const sum = { downloadBytes: 0, uploadBytes: 0, coveredMs: 0, downloadBps: 0, uploadBps: 0 };
  for (const { downloadBytes, uploadBytes, coveredMs } of clients) {
    sum.downloadBytes += downloadBytes;
    sum.uploadBytes += uploadBytes;
    sum.coveredMs = Math.max(sum.coveredMs, coveredMs);
    // A stored block always covers some time: only a later reading makes one.
    sum.downloadBps += (downloadBytes * 8_000) / coveredMs;
    sum.uploadBps += (uploadBytes * 8_000) / coveredMs;
  }
  return sum;
}

const ratesOf = (block: ReturnType<typeof together>) => ({
  downloadBps: Math.round(block.downloadBps),
  uploadBps: Math.round(block.uploadBps),
});

/** The block being filled may have nothing yet, so the one before it still counts as latest. */
function latestOf(blocks: ReadonlyMap<number, ReturnType<typeof together>>, current: number) {
  const at = [current, current - BUCKET_MS].find((start) => blocks.has(start));
  return at === undefined ? null : { ...ratesOf(blocks.get(at)!), at };
}

/** `current` is the start of the block being filled. */
function usageOf({ connectionId, name, blocks: held }: Source, current: number): DeviceUsage {
  const blocks = new Map([...held].map(([start, clients]) => [start, together(clients.values())]));
  const total = { downloadBytes: 0, uploadBytes: 0, coveredMs: 0 };
  for (const block of blocks.values()) {
    total.downloadBytes += block.downloadBytes;
    total.uploadBytes += block.uploadBytes;
    total.coveredMs += block.coveredMs;
  }
  return {
    source: { connectionId, name },
    rate: latestOf(blocks, current),
    hour: Array.from({ length: DEVICE_USAGE_POINTS }, (_, index) => {
      const block = blocks.get(current - (DEVICE_USAGE_POINTS - 1 - index) * BUCKET_MS);
      return block ? ratesOf(block) : null;
    }),
    dayDownloadBytes: total.downloadBytes,
    dayUploadBytes: total.uploadBytes,
    dayCoveredMs: Math.min(total.coveredMs, DEVICE_LIMITS.historyMs),
  };
}

const newest = (source: Source) => Math.max(...source.blocks.keys());

/**
 * The blocks kept since `from`, grouped by record and source, for one set of records or for every
 * linked one. One query however many records there are.
 */
function heldBlocks(db: DatabaseSync, from: number, assetIds?: readonly number[]) {
  const rows = syncDatabase(db)
    .select({
      assetId: sightings.assetId,
      connectionId: sightings.connectionId,
      name: integrationInstances.name,
      externalId: sightings.externalId,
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
        assetIds ? inArray(sightings.assetId, [...assetIds]) : isNotNull(sightings.assetId),
        gte(traffic.startAt, from),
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
      blocks: new Map<number, Map<string, Block>>(),
    };
    sources.set(row.connectionId, source);
    const clients = source.blocks.get(row.startAt) ?? new Map<string, Block>();
    source.blocks.set(row.startAt, clients);
    // One client has several sightings after a change of address or access point.
    const held = clients.get(row.externalId);
    clients.set(row.externalId, {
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
      return [assetId, chosen!];
    }),
  );
}

const blockAt = (now: number) => Math.floor(now / BUCKET_MS) * BUCKET_MS;

/** By asset id; a record no source counted has no entry. */
export function deviceUsage(
  db: DatabaseSync,
  assetIds: readonly number[],
  now: number,
): Map<number, DeviceUsage> {
  if (assetIds.length === 0) return new Map();
  const current = blockAt(now);
  const found = heldBlocks(db, current + BUCKET_MS - DEVICE_LIMITS.historyMs, assetIds);
  return new Map([...found].map(([assetId, source]) => [assetId, usageOf(source, current)]));
}

/**
 * The latest five-minute average of every linked record, by asset id. It reads two blocks and not
 * the day behind them, so it stays small however many records are asked for.
 */
export function latestDeviceRates(db: DatabaseSync, now: number) {
  const current = blockAt(now);
  const found = heldBlocks(db, current - BUCKET_MS);
  return new Map(
    [...found].flatMap(([assetId, { connectionId, name, blocks }]) => {
      const summed = new Map(
        [...blocks].map(([start, clients]) => [start, together(clients.values())]),
      );
      const latest = latestOf(summed, current);
      return latest ? [[assetId, { ...latest, source: { connectionId, name } }] as const] : [];
    }),
  );
}
