import { and, asc, eq, inArray, lt } from 'drizzle-orm';
import {
  capacityBuckets,
  capacityDeliveries,
  capacityIncidents,
  capacityMaintenanceEvents,
  capacitySamples,
  capacitySeries,
  capacityTransitions,
  type SyncDatabase,
} from '@homora/db';
import { DAY, HOUR } from './rollups.js';

type Series = typeof capacitySeries.$inferSelect;
const DAY_RETENTION = 730 * DAY;

function pruneSuppressed(db: SyncDatabase, seriesId: string, now: number) {
  const expired = db
    .select({ id: capacityMaintenanceEvents.id })
    .from(capacityMaintenanceEvents)
    .where(
      and(
        eq(capacityMaintenanceEvents.seriesId, seriesId),
        lt(capacityMaintenanceEvents.observedAt, now - DAY_RETENTION),
      ),
    )
    .limit(1000)
    .all();
  if (expired.length > 0)
    db.delete(capacityMaintenanceEvents)
      .where(
        inArray(
          capacityMaintenanceEvents.id,
          expired.map((event) => event.id),
        ),
      )
      .run();
}
function pruneRaw(db: SyncDatabase, series: Series, now: number) {
  const before = Math.min(now - 7 * DAY, series.hourlyThrough ?? 0);
  const rows = db
    .select({ at: capacitySamples.observedAt })
    .from(capacitySamples)
    .where(and(eq(capacitySamples.seriesId, series.id), lt(capacitySamples.observedAt, before)))
    .orderBy(asc(capacitySamples.observedAt))
    .limit(1000)
    .all();
  if (rows.length > 0)
    db.delete(capacitySamples)
      .where(
        and(
          eq(capacitySamples.seriesId, series.id),
          inArray(
            capacitySamples.observedAt,
            rows.map((r) => r.at),
          ),
        ),
      )
      .run();
}
function pruneBuckets(db: SyncDatabase, series: Series, now: number) {
  for (const [resolution, before] of [
    [HOUR, Math.min(now - 90 * DAY, series.dailyThrough ?? 0)],
    [DAY, now - DAY_RETENTION],
  ] as const) {
    const rows = db
      .select({ at: capacityBuckets.startAt })
      .from(capacityBuckets)
      .where(
        and(
          eq(capacityBuckets.seriesId, series.id),
          eq(capacityBuckets.resolutionMs, resolution),
          lt(capacityBuckets.startAt, before - resolution),
        ),
      )
      .orderBy(asc(capacityBuckets.startAt))
      .limit(1000)
      .all();
    if (rows.length > 0)
      db.delete(capacityBuckets)
        .where(
          and(
            eq(capacityBuckets.seriesId, series.id),
            eq(capacityBuckets.resolutionMs, resolution),
            inArray(
              capacityBuckets.startAt,
              rows.map((r) => r.at),
            ),
          ),
        )
        .run();
  }
}
function pruneIncidents(db: SyncDatabase, seriesId: string, now: number) {
  const expired = db
    .select({ id: capacityIncidents.id })
    .from(capacityIncidents)
    .where(
      and(
        eq(capacityIncidents.seriesId, seriesId),
        lt(capacityIncidents.endedAt, now - DAY_RETENTION),
      ),
    )
    .limit(100)
    .all();
  for (const incident of expired) {
    const pending = db
      .select({ id: capacityTransitions.id })
      .from(capacityTransitions)
      .innerJoin(capacityDeliveries, eq(capacityDeliveries.transitionId, capacityTransitions.id))
      .where(
        and(
          eq(capacityTransitions.incidentId, incident.id),
          eq(capacityDeliveries.status, 'pending'),
        ),
      )
      .limit(1)
      .get();
    if (!pending) db.delete(capacityIncidents).where(eq(capacityIncidents.id, incident.id)).run();
  }
}
function pruneSeries(db: SyncDatabase, series: Series, now: number) {
  if (series.retiredAt === null || series.retiredAt >= now - DAY_RETENTION) return;
  const sample = db
    .select({ id: capacitySamples.seriesId })
    .from(capacitySamples)
    .where(eq(capacitySamples.seriesId, series.id))
    .limit(1)
    .get();
  const bucket = db
    .select({ id: capacityBuckets.seriesId })
    .from(capacityBuckets)
    .where(eq(capacityBuckets.seriesId, series.id))
    .limit(1)
    .get();
  const incident = db
    .select({ id: capacityIncidents.id })
    .from(capacityIncidents)
    .where(eq(capacityIncidents.seriesId, series.id))
    .limit(1)
    .get();
  if (!sample && !bucket && !incident)
    db.delete(capacitySeries).where(eq(capacitySeries.id, series.id)).run();
}
/** Caller prunes only after committed watermarks, in bounded batches and one transaction. */
export function pruneCapacity(db: SyncDatabase, seriesId: string, now: number) {
  const series = db.select().from(capacitySeries).where(eq(capacitySeries.id, seriesId)).get();
  if (!series) throw new Error('Invalid capacity series');
  pruneSuppressed(db, seriesId, now);
  pruneRaw(db, series, now);
  pruneBuckets(db, series, now);
  pruneIncidents(db, seriesId, now);
  pruneSeries(db, series, now);
}
