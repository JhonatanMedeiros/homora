import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { and, desc, eq, gte, isNull, lte } from 'drizzle-orm';
import { z } from 'zod';
import {
  capacityBuckets,
  capacityMaintenanceEvents,
  capacitySamples,
  capacitySeries,
  syncDatabase,
} from '@homora/db';
import { capacity } from '@homora/contracts';
import { errorBody, registerRoute } from '../../core/http/index.js';
import { forecastCapacity } from './reporting/index.js';
import { capacityFreshness } from './thresholds.js';
import { createCapacityStore } from './storage/index.js';

const severity = z.enum(['normal', 'attention', 'critical']);

function registerMaintenanceEvents(app: FastifyInstance, sqlite: DatabaseSync) {
  const db = syncDatabase(sqlite);
  registerRoute(app, capacity.maintenanceEvents, ({ params, reply }) => {
    const exists = db
      .select({ id: capacitySeries.id })
      .from(capacitySeries)
      .where(eq(capacitySeries.id, params.id))
      .get();
    if (!exists) return reply.code(404).send(errorBody('not-found'));
    const events = db
      .select()
      .from(capacityMaintenanceEvents)
      .where(eq(capacityMaintenanceEvents.seriesId, params.id))
      .orderBy(desc(capacityMaintenanceEvents.observedAt))
      .limit(100)
      .all();
    return {
      events: events.map((event) => ({
        id: event.id,
        observedAt: event.observedAt,
        previousSeverity: severity.parse(event.previousSeverity),
        severity: severity.parse(event.severity),
        value: event.value,
      })),
    };
  });
}

function registerHistory(app: FastifyInstance, sqlite: DatabaseSync) {
  const db = syncDatabase(sqlite);
  const store = createCapacityStore(sqlite);
  registerRoute(app, capacity.history, ({ params, query, reply }) => {
    const exists = db
      .select({ id: capacitySeries.id })
      .from(capacitySeries)
      .where(eq(capacitySeries.id, params.id))
      .get();
    if (!exists) return reply.code(404).send(errorBody('not-found'));
    if (query.resolution === 'raw') {
      const points = store.history(params.id, query.from, query.to, 1001);
      return {
        resolution: query.resolution,
        points: points.slice(0, 1000).map((point) => ({
          at: point.observedAt,
          used: point.used,
          total: point.total,
        })),
        buckets: [],
        truncated: points.length > 1000,
      };
    }
    return bucketHistory(db, params.id, query.resolution, query.from, query.to);
  });
}

function bucketHistory(
  db: ReturnType<typeof syncDatabase>,
  seriesId: string,
  kind: 'hour' | 'day',
  from: number,
  to: number,
) {
  const resolution = kind === 'hour' ? 3_600_000 : 86_400_000;
  const buckets = db
    .select()
    .from(capacityBuckets)
    .where(
      and(
        eq(capacityBuckets.seriesId, seriesId),
        eq(capacityBuckets.resolutionMs, resolution),
        gte(capacityBuckets.startAt, from),
        lte(capacityBuckets.startAt, to),
      ),
    )
    .orderBy(desc(capacityBuckets.startAt))
    .limit(1001)
    .all();
  return {
    resolution: kind,
    points: [],
    buckets: buckets.slice(0, 1000).map((b) => ({
      at: b.startAt,
      count: b.count,
      expected: b.expected,
      min: b.min,
      max: b.max,
      usedSum: b.usedSum,
      totalSum: b.totalSum,
    })),
    truncated: buckets.length > 1000,
  };
}

function registerForecast(app: FastifyInstance, sqlite: DatabaseSync) {
  const db = syncDatabase(sqlite);
  registerRoute(app, capacity.forecast, ({ params, reply }) => {
    const row = db
      .select()
      .from(capacitySeries)
      .where(and(eq(capacitySeries.id, params.id), isNull(capacitySeries.retiredAt)))
      .get();
    if (!row) return reply.code(404).send(errorBody('not-found'));
    const last = db
      .select({ at: capacitySamples.observedAt })
      .from(capacitySamples)
      .where(eq(capacitySamples.seriesId, params.id))
      .orderBy(desc(capacitySamples.observedAt))
      .limit(1)
      .get();
    const now = Date.now();
    if (
      row.lastAttemptStatus === 'unavailable' ||
      capacityFreshness(last?.at ?? null, now, row.intervalMs) !== 'fresh'
    )
      return { status: 'unavailable' as const, reason: 'stale' as const };
    const daily = db
      .select()
      .from(capacityBuckets)
      .where(
        and(eq(capacityBuckets.seriesId, params.id), eq(capacityBuckets.resolutionMs, 86_400_000)),
      )
      .orderBy(desc(capacityBuckets.startAt))
      .limit(90)
      .all();
    return forecastCapacity(row.metric, daily, now);
  });
}

export function registerCapacityHistoryRoutes(app: FastifyInstance, sqlite: DatabaseSync) {
  registerMaintenanceEvents(app, sqlite);
  registerHistory(app, sqlite);
  registerForecast(app, sqlite);
}
