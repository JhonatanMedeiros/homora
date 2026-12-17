import type { DatabaseSync } from 'node:sqlite';
import { and, asc, eq, lt, lte, sql } from 'drizzle-orm';
import { z } from 'zod';
import {
  capacityDeliveries,
  capacityIncidents,
  capacitySeries,
  capacityTransitions,
  syncDatabase,
} from '@homora/db';
import {
  readAlertRestorePause,
  type CapacityNotificationEvent,
} from '../../notifications/index.js';
import { capacityMaintenance } from '../maintenance.js';

export type SendCapacity = (
  channelId: number,
  event: CapacityNotificationEvent,
) => Promise<'delivered' | 'failed' | 'cancelled' | 'paused'>;
export type DeliveryCycle = {
  sqlite: DatabaseSync;
  send: SendCapacity;
  clock: () => number;
  stopped: () => boolean;
};
type Db = ReturnType<typeof syncDatabase>;
const metric = z.enum(['cpu', 'memory', 'disk']);
const severity = z.enum(['normal', 'attention', 'critical']);

function dueDeliveries(db: Db, now: number) {
  return db
    .select({
      delivery: capacityDeliveries,
      transition: capacityTransitions,
      incident: capacityIncidents,
      series: capacitySeries,
    })
    .from(capacityDeliveries)
    .innerJoin(capacityTransitions, eq(capacityTransitions.id, capacityDeliveries.transitionId))
    .innerJoin(capacityIncidents, eq(capacityIncidents.id, capacityTransitions.incidentId))
    .innerJoin(capacitySeries, eq(capacitySeries.id, capacityIncidents.seriesId))
    .where(
      and(
        eq(capacityDeliveries.status, 'pending'),
        lte(capacityDeliveries.nextAttemptAt, now),
        sql`(${capacitySeries.maintenanceServiceId} IS NULL OR (
        EXISTS (SELECT 1 FROM monitors m WHERE m.id = ${capacitySeries.maintenanceServiceId})
        AND NOT EXISTS (SELECT 1 FROM service_maintenance m
          WHERE m.service_id = ${capacitySeries.maintenanceServiceId}
            AND m.starts_at <= ${now} AND m.ends_at > ${now})
      ))`,
        sql`NOT EXISTS (
        SELECT 1 FROM capacity_deliveries earlier_delivery
        JOIN capacity_transitions earlier_transition
          ON earlier_transition.id = earlier_delivery.transition_id
        WHERE earlier_delivery.channel_id = ${capacityDeliveries.channelId}
          AND earlier_delivery.status = 'pending'
          AND earlier_transition.incident_id = ${capacityTransitions.incidentId}
          AND earlier_transition.observed_at < ${capacityTransitions.observedAt}
      )`,
      ),
    )
    .orderBy(asc(capacityTransitions.observedAt), asc(capacityTransitions.id))
    .limit(100)
    .all();
}
type Due = ReturnType<typeof dueDeliveries>[number];

function previousDeliveries(db: Db, row: Due) {
  return db
    .select({ status: capacityDeliveries.status, severity: capacityTransitions.severity })
    .from(capacityDeliveries)
    .innerJoin(capacityTransitions, eq(capacityDeliveries.transitionId, capacityTransitions.id))
    .where(
      and(
        eq(capacityDeliveries.channelId, row.delivery.channelId),
        eq(capacityTransitions.incidentId, row.incident.id),
        lt(capacityTransitions.observedAt, row.transition.observedAt),
      ),
    )
    .all();
}

async function sendTransition(
  context: DeliveryCycle,
  row: Due,
  previous: ReturnType<typeof previousDeliveries>,
) {
  const level = severity.safeParse(row.transition.severity);
  const kind = metric.safeParse(row.series.metric);
  if (
    !level.success ||
    !kind.success ||
    (level.data === 'normal' &&
      !previous.some((item) => item.status === 'delivered' && item.severity !== 'normal'))
  )
    return 'cancelled' as const;
  const event: CapacityNotificationEvent = {
    event: `capacity-${level.data}`,
    service: { id: 0, name: row.series.resourceName },
    at: new Date(row.transition.observedAt).toISOString(),
    capacity: {
      eventId: row.transition.id,
      incidentId: row.incident.id,
      metric: kind.data,
      value: row.transition.value,
      threshold: row.transition.threshold,
    },
  };
  try {
    return await context.send(row.delivery.channelId, event);
  } catch {
    return 'failed' as const;
  }
}

async function deliver(context: DeliveryCycle, db: Db, row: Due) {
  if (context.stopped() || readAlertRestorePause(context.sqlite)) return;
  const current = db
    .select()
    .from(capacityDeliveries)
    .where(
      and(
        eq(capacityDeliveries.transitionId, row.transition.id),
        eq(capacityDeliveries.channelId, row.delivery.channelId),
      ),
    )
    .get();
  if (!current || current.status !== 'pending') return;
  const at = context.clock();
  if (
    capacityMaintenance(context.sqlite, row.series.maintenanceServiceId, null, at, at).kind !==
    'inactive'
  )
    return;
  const previous = previousDeliveries(db, row);
  if (previous.some((item) => item.status === 'pending')) return;
  const result = await sendTransition(context, row, previous);
  if (context.stopped() || result === 'paused') return;
  const attempts = current.attempts + 1;
  const status = result === 'failed' && attempts < 8 ? 'pending' : result;
  db.update(capacityDeliveries)
    .set({
      status,
      attempts,
      nextAttemptAt: context.clock() + Math.min(3_600_000, 60_000 * 2 ** (attempts - 1)),
    })
    .where(
      and(
        eq(capacityDeliveries.transitionId, row.transition.id),
        eq(capacityDeliveries.channelId, row.delivery.channelId),
        eq(capacityDeliveries.status, 'pending'),
      ),
    )
    .run();
}

/** Each cycle selects one transition per incident and channel and bounds concurrency. */
export async function deliverCapacityCycle(context: DeliveryCycle) {
  // While restored alerts await a decision nothing is reserved, not even the new ones.
  if (readAlertRestorePause(context.sqlite)) return;
  const db = syncDatabase(context.sqlite);
  const due = dueDeliveries(db, context.clock());
  async function nextDelivery(): Promise<void> {
    const row = due.shift();
    if (!row || context.stopped()) return;
    await deliver(context, db, row);
    return nextDelivery();
  }
  const results = await Promise.allSettled(
    Array.from({ length: Math.min(8, due.length) }, () => nextDelivery()),
  );
  const failure = results.find((result) => result.status === 'rejected');
  if (failure?.status === 'rejected') throw failure.reason;
}
