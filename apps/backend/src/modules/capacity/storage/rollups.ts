import { and, eq, gte, lt } from 'drizzle-orm';
import { capacityBuckets, capacitySamples, capacitySeries, type SyncDatabase } from '@homora/db';
import { aggregateCapacity } from '../reporting/index.js';

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;
type Series = typeof capacitySeries.$inferSelect;
const aligned = (at: number, size: number) => Math.floor(at / size) * size;

function rollupDay(db: SyncDatabase, series: Series, day: number) {
  const buckets = db
    .select()
    .from(capacityBuckets)
    .where(
      and(
        eq(capacityBuckets.seriesId, series.id),
        eq(capacityBuckets.resolutionMs, HOUR),
        gte(capacityBuckets.startAt, day),
        lt(capacityBuckets.startAt, day + DAY),
      ),
    )
    .all();
  if (buckets.length > 0)
    db.insert(capacityBuckets)
      .values({
        seriesId: series.id,
        resolutionMs: DAY,
        startAt: day,
        count: buckets.reduce((sum, b) => sum + b.count, 0),
        expected: DAY / series.intervalMs,
        min: Math.min(...buckets.map((b) => b.min)),
        max: Math.max(...buckets.map((b) => b.max)),
        usedSum: buckets.reduce((sum, b) => sum + b.usedSum, 0),
        totalSum: buckets.reduce((sum, b) => sum + b.totalSum, 0),
        minTotal: Math.min(...buckets.map((b) => b.minTotal)),
        maxTotal: Math.max(...buckets.map((b) => b.maxTotal)),
      })
      .onConflictDoNothing()
      .run();
  db.update(capacitySeries)
    .set({ dailyThrough: day + DAY })
    .where(eq(capacitySeries.id, series.id))
    .run();
}

function rollupHour(db: SyncDatabase, series: Series, hour: number) {
  const samples = db
    .select()
    .from(capacitySamples)
    .where(
      and(
        eq(capacitySamples.seriesId, series.id),
        gte(capacitySamples.observedAt, hour),
        lt(capacitySamples.observedAt, hour + HOUR),
      ),
    )
    .all();
  const bucket = aggregateCapacity(
    samples.map((s) => ({ at: s.observedAt, used: s.used, total: s.total })),
    hour,
    HOUR,
    series.intervalMs,
  );
  if (bucket)
    db.insert(capacityBuckets)
      .values({
        seriesId: series.id,
        resolutionMs: HOUR,
        startAt: hour,
        count: bucket.count,
        expected: bucket.expected,
        min: bucket.min,
        max: bucket.max,
        usedSum: bucket.usedSum,
        totalSum: bucket.totalSum,
        minTotal: bucket.minTotal,
        maxTotal: bucket.maxTotal,
      })
      .onConflictDoNothing()
      .run();
  db.update(capacitySeries)
    .set({ hourlyThrough: hour + HOUR })
    .where(eq(capacitySeries.id, series.id))
    .run();
}

/** Caller commits the bucket and watermark together in one transaction. */
export function advanceCapacityRollup(db: SyncDatabase, seriesId: string, now: number) {
  const series = db.select().from(capacitySeries).where(eq(capacitySeries.id, seriesId)).get();
  if (!series) throw new Error('Invalid capacity series');
  const hour = series.hourlyThrough ?? aligned(series.createdAt, HOUR);
  const day = series.dailyThrough ?? aligned(series.createdAt, DAY);
  const retiredEnd = series.retiredAt === null ? Infinity : Math.ceil(series.retiredAt / DAY) * DAY;
  if (day + DAY <= hour) {
    rollupDay(db, series, day);
    return true;
  }
  // Seal only after two intervals, the maximum accepted lateness.
  if (hour + HOUR > Math.min(now - 2 * series.intervalMs, retiredEnd)) return false;
  rollupHour(db, series, hour);
  return true;
}
