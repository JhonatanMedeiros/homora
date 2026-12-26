/** How connectivity checks and recorded interface traffic went over a period, in few points. */
import type { DatabaseSync } from 'node:sqlite';
import { connectivityReferences } from '../devices/index.js';
import { createRollupStore } from '../monitoring/index.js';
import { listTrafficSources, trafficHistory } from '../traffic/index.js';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** At most 45 points a series. Each step is a multiple of the one the traffic history is read in. */
export const TREND_VIEWS = {
  '24h': { spanMs: DAY, stepMs: HOUR },
  '7d': { spanMs: 7 * DAY, stepMs: 6 * HOUR },
  '30d': { spanMs: 30 * DAY, stepMs: DAY },
  '90d': { spanMs: 90 * DAY, stepMs: 2 * DAY },
} as const;
export type TrendPeriod = keyof typeof TREND_VIEWS;
export const TREND_PERIODS = ['24h', '7d', '30d', '90d'] as const satisfies readonly TrendPeriod[];

/** Traffic series in one answer. */
export const SERIES_LIMIT = 8;

type Timeline = { from: number; stepMs: number; starts: number[] };

function timeline(period: TrendPeriod, now: number): Timeline {
  const { spanMs, stepMs } = TREND_VIEWS[period];
  const length = spanMs / stepMs;
  const from = (Math.floor(now / stepMs) - length + 1) * stepMs;
  return { from, stepMs, starts: Array.from({ length }, (_, index) => from + index * stepMs) };
}

type Checks = { answered: number; failed: number; unjudged: number };

/** Null counts are a time with no check at all, which is not a time without failures. */
function availability(db: DatabaseSync, line: Timeline, now: number) {
  const rollups = createRollupStore(db);
  const references = connectivityReferences(db);
  return (['external', 'local'] as const).flatMap((kind) => {
    const ofKind = references.filter((item) => item.kind === kind);
    if (ofKind.length === 0) return [];
    const points: (Checks | null)[] = line.starts.map(() => null);
    for (const { monitor } of ofKind)
      for (const row of rollups.hourly(monitor.id, line.from, now + 1)) {
        const index = Math.floor((row.hour - line.from) / line.stepMs);
        if (index < 0 || index >= points.length) continue;
        const point = (points[index] ??= { answered: 0, failed: 0, unjudged: 0 });
        point.answered += row.up;
        point.failed += row.down;
        point.unjudged += row.unknown;
      }
    return [
      {
        kind,
        references: ofKind.length,
        points: line.starts.map((at, index) => ({
          at,
          ...(points[index] ?? { answered: null, failed: null, unjudged: null }),
        })),
      },
    ];
  });
}

/**
 * The devices of each source, WAN first. Their names are the router's text, so a number stands for
 * each; `wan` is null when the last reading no longer says what the device carries.
 */
function devicesOf(db: DatabaseSync, connectionId: number | undefined) {
  return listTrafficSources(db, () => false)
    .filter((source) => connectionId === undefined || source.connectionId === connectionId)
    .flatMap((source) =>
      source.devices
        .map(({ device, names }) => ({
          device,
          wan: names.length === 0 ? null : names.some((name) => name.startsWith('wan')),
        }))
        .sort(
          (a, b) =>
            Number(b.wan === true) - Number(a.wan === true) || (a.device < b.device ? -1 : 1),
        )
        .map(({ device, wan }, index) => ({
          connectionId: source.connectionId,
          interface: index + 1,
          wan,
          recording: source.recording,
          device,
        })),
    )
    .sort((a, b) => Number(b.wan === true) - Number(a.wan === true));
}

type Bytes = { rxBytes: number | null; txBytes: number | null; coveredMs: number };

const add = (sum: number | null, value: number | null) =>
  value === null ? sum : (sum ?? 0) + value;

function series(
  db: DatabaseSync,
  item: ReturnType<typeof devicesOf>[number],
  period: TrendPeriod,
  line: Timeline,
  now: number,
) {
  const points: Bytes[] = line.starts.map(() => ({ rxBytes: null, txBytes: null, coveredMs: 0 }));
  const total: Bytes = { rxBytes: null, txBytes: null, coveredMs: 0 };
  for (const read of trafficHistory(db, item.connectionId, item.device, period, now).points) {
    const point = points[Math.floor((read.at - line.from) / line.stepMs)];
    if (!point) continue;
    for (const sum of [point, total]) {
      sum.rxBytes = add(sum.rxBytes, read.rxBytes);
      sum.txBytes = add(sum.txBytes, read.txBytes);
      sum.coveredMs += read.coveredMs;
    }
  }
  const { device: _device, ...rest } = item;
  return {
    ...rest,
    ...total,
    points: line.starts.map((at, index) => ({ at, ...points[index]! })),
  };
}

export function readNetworkTrends(
  db: DatabaseSync,
  { period, connectionId }: { period: TrendPeriod; connectionId?: number },
  now = Date.now(),
) {
  const line = timeline(period, now);
  const devices = devicesOf(db, connectionId);
  return {
    period,
    from: line.from,
    to: now,
    stepMs: line.stepMs,
    connectivity: availability(db, line, now),
    traffic: devices.slice(0, SERIES_LIMIT).map((item) => series(db, item, period, line, now)),
    trafficSeriesTotal: devices.length,
    truncated: devices.length > SERIES_LIMIT,
  };
}
