import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { and, desc, eq, inArray, isNull, lte, min, ne, notExists, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import {
  alertDecisions,
  alertFollowUps,
  alertIncidentAcknowledgements,
  alertMeasurementAcknowledgements,
  measurementIncidents,
  monitors,
  notificationChannels,
  serviceIncidents,
  syncDatabase,
} from '@homora/db';
import { alertScheduleSchema, type AlertRoutingRule } from '@homora/contracts';
import type { AlertRoutingEvent } from './alert-routing.js';
import { matchesAlertSelector } from './alert-routing.js';
import type { NotificationEvent } from './notification-transitions.js';
import { notificationEventSchema } from './alert-event-schema.js';
import { createAlertControlsStore } from './alert-controls-store.js';
import { createAlertDeliveryStore } from './alert-delivery-store.js';
import { nextNotificationWindow } from './alert-schedule.js';

const followUpRow = z.object({
  id: z.number(),
  decisionId: z.number(),
  incidentId: z.number().nullable(),
  measurementIncidentId: z.number().nullable(),
  channelId: z.number(),
  step: z.number(),
  occurrence: z.number(),
  kind: z.enum(['reminder', 'escalation']),
  deadlineAt: z.number(),
  schedule: z.string().nullable(),
  event: z.string(),
  eventType: z.enum(['down', 'reported', 'agent-down', 'measurement-down']),
  monitorId: z.number().nullable(),
  groupId: z.number().nullable(),
  severity: z.enum(['info', 'warning', 'critical']),
});
type FollowUp = z.infer<typeof followUpRow>;

/** The source transition and the future steps are stored in the caller's transaction. */
export function scheduleAlertFollowUps(
  db: DatabaseSync,
  rule: AlertRoutingRule | undefined,
  decisionId: number,
  context: AlertRoutingEvent,
  event: NotificationEvent,
  now: number,
) {
  if (
    !rule?.followUps ||
    rule.action.kind !== 'deliver' ||
    (event.event !== 'down' && event.event !== 'reported')
  )
    return;
  const measurementId =
    event.event === 'down'
      ? (event.agent?.incidentId ?? event.measurement?.incidentId ?? null)
      : null;
  if (context.monitorId === null && measurementId === null) return;
  const database = syncDatabase(db);
  rule.followUps.forEach((step, index) => {
    for (let occurrence = 0; occurrence <= step.repeats; occurrence++) {
      const deadline = now + step.delayMs + occurrence * (step.repeatEveryMs ?? 0);
      for (const channelId of step.channelIds)
        database
          .insert(alertFollowUps)
          .values({
            decisionId,
            channelId,
            step: index,
            occurrence,
            kind: step.kind,
            deadlineAt: deadline,
            nextAttemptAt: deadline,
            schedule: rule.schedule ? JSON.stringify(rule.schedule) : null,
            measurementIncidentId: measurementId,
          })
          .onConflictDoNothing()
          .run();
    }
  });
}

function currentMeasurement(db: DatabaseSync, id: number) {
  const database = syncDatabase(db);
  const open = database
    .select({ id: measurementIncidents.id })
    .from(measurementIncidents)
    .where(
      and(
        eq(measurementIncidents.id, id),
        isNull(measurementIncidents.endedAt),
        notExists(
          database
            .select({ id: alertMeasurementAcknowledgements.incidentId })
            .from(alertMeasurementAcknowledgements)
            .where(eq(alertMeasurementAcknowledgements.incidentId, measurementIncidents.id)),
        ),
      ),
    )
    .get();
  return open ? { state: 'open' as const, id } : { state: 'closed' as const };
}
function currentIncident(db: DatabaseSync, item: FollowUp, event: NotificationEvent) {
  if (item.measurementIncidentId !== null)
    return currentMeasurement(db, item.measurementIncidentId);
  if (item.monitorId === null) return { state: 'closed' as const };
  const latest = z
    .object({ id: z.number() })
    .optional()
    .parse(
      syncDatabase(db)
        .select({ id: alertDecisions.id })
        .from(alertDecisions)
        .where(
          and(
            eq(alertDecisions.monitorId, item.monitorId),
            inArray(alertDecisions.eventType, [
              item.eventType,
              item.eventType === 'down' ? 'up' : 'reported-resolved',
            ]),
          ),
        )
        .orderBy(desc(alertDecisions.id))
        .limit(1)
        .get(),
    );
  if (latest?.id !== item.decisionId) return { state: 'closed' as const };
  const sourceAt = Date.parse(event.at);
  if (!Number.isFinite(sourceAt)) return { state: 'closed' as const };
  const row = z
    .object({ id: z.number(), endedAt: z.number().nullable(), acknowledged: z.number() })
    .optional()
    .parse(
      syncDatabase(db)
        .select({
          id: serviceIncidents.id,
          endedAt: serviceIncidents.endedAt,
          acknowledged: sql<number>`exists ${syncDatabase(db).select({ id: alertIncidentAcknowledgements.incidentId }).from(alertIncidentAcknowledgements).where(eq(alertIncidentAcknowledgements.incidentId, serviceIncidents.id))}`,
        })
        .from(serviceIncidents)
        .where(
          and(
            eq(serviceIncidents.serviceId, item.monitorId),
            eq(serviceIncidents.origin, item.eventType === 'down' ? 'automatic' : 'manual'),
            lte(serviceIncidents.startedAt, sourceAt),
            item.incidentId === null ? undefined : eq(serviceIncidents.id, item.incidentId),
          ),
        )
        .orderBy(desc(serviceIncidents.startedAt), desc(serviceIncidents.id))
        .limit(1)
        .get(),
    );
  if (!row) {
    if (
      item.incidentId !== null ||
      !syncDatabase(db)
        .select({ id: monitors.id })
        .from(monitors)
        .where(eq(monitors.id, item.monitorId))
        .get()
    )
      return { state: 'closed' as const };
    return { state: 'waiting' as const };
  }
  if (row.endedAt !== null || row.acknowledged) return { state: 'closed' as const };
  return { state: 'open' as const, id: row.id };
}

function setState(db: DatabaseSync, id: number, state: 'cancelled' | 'skipped', reason: string) {
  syncDatabase(db)
    .update(alertFollowUps)
    .set({ state, reason })
    .where(and(eq(alertFollowUps.id, id), eq(alertFollowUps.state, 'pending')))
    .run();
}

function deferForSilence(db: DatabaseSync, item: FollowUp, now: number): boolean {
  const context = {
    monitorId: item.monitorId,
    groupId: item.groupId,
    eventType: item.eventType,
    severity: item.severity,
  };
  const silence = createAlertControlsStore(db)
    .activeSilences(now)
    .filter(({ selector }) => matchesAlertSelector(selector, context));
  if (silence.length > 0) {
    syncDatabase(db)
      .update(alertFollowUps)
      .set({ nextAttemptAt: Math.max(...silence.map(({ endsAt }) => endsAt)), reason: 'Silenced' })
      .where(eq(alertFollowUps.id, item.id))
      .run();
    return true;
  }
  return false;
}

function processStep(db: DatabaseSync, item: FollowUp, now: number) {
  const event = notificationEventSchema.parse(JSON.parse(item.event) as unknown);
  const incident = currentIncident(db, item, event);
  if (incident.state === 'closed')
    return setState(db, item.id, 'cancelled', 'Incident closed or acknowledged');
  if (incident.state === 'waiting') {
    syncDatabase(db)
      .update(alertFollowUps)
      .set({ nextAttemptAt: now + 5000, reason: 'Awaiting incident' })
      .where(eq(alertFollowUps.id, item.id))
      .run();
    return;
  }
  if (item.measurementIncidentId === null)
    syncDatabase(db)
      .update(alertFollowUps)
      .set({ incidentId: incident.id })
      .where(and(eq(alertFollowUps.decisionId, item.decisionId), isNull(alertFollowUps.incidentId)))
      .run();
  const channel = syncDatabase(db)
    .select({ id: notificationChannels.id })
    .from(notificationChannels)
    .where(and(eq(notificationChannels.id, item.channelId), eq(notificationChannels.enabled, true)))
    .get();
  if (!channel) return setState(db, item.id, 'cancelled', 'Channel unavailable');
  if (deferForSilence(db, item, now)) return;
  const schedule = item.schedule
    ? alertScheduleSchema.parse(JSON.parse(item.schedule) as unknown)
    : null;
  const dueAt = nextNotificationWindow(schedule, now);
  if (dueAt > now) {
    syncDatabase(db)
      .update(alertFollowUps)
      .set({ nextAttemptAt: dueAt, reason: 'Outside notification window' })
      .where(eq(alertFollowUps.id, item.id))
      .run();
    return;
  }
  const followUp = {
    kind: item.kind,
    step: item.step,
    occurrence: item.occurrence,
    incidentId: incident.id,
  };
  createAlertDeliveryStore(db).enqueue(
    item.channelId,
    { ...event, followUp },
    now,
    item.decisionId,
    now,
    schedule,
    null,
    item.id,
  );
  syncDatabase(db)
    .update(alertFollowUps)
    .set({ state: 'queued', reason: null })
    .where(eq(alertFollowUps.id, item.id))
    .run();
}

/** Reconciles only the latest due step per incident/channel after downtime or a closed window. */
export function reconcileAlertFollowUps(db: DatabaseSync, now: number) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const database = syncDatabase(db);
    const candidate = alias(alertFollowUps, 'candidate');
    const latest = database
      .select({ id: candidate.id })
      .from(candidate)
      .where(
        and(
          eq(candidate.decisionId, alertFollowUps.decisionId),
          eq(candidate.channelId, alertFollowUps.channelId),
          eq(candidate.state, 'pending'),
          lte(candidate.deadlineAt, now),
        ),
      )
      .orderBy(desc(candidate.deadlineAt), desc(candidate.step), desc(candidate.occurrence))
      .limit(1);
    const rows = database
      .select({
        id: alertFollowUps.id,
        decisionId: alertFollowUps.decisionId,
        incidentId: alertFollowUps.incidentId,
        measurementIncidentId: alertFollowUps.measurementIncidentId,
        channelId: alertFollowUps.channelId,
        step: alertFollowUps.step,
        occurrence: alertFollowUps.occurrence,
        kind: alertFollowUps.kind,
        deadlineAt: alertFollowUps.deadlineAt,
        schedule: alertFollowUps.schedule,
        event: alertDecisions.event,
        eventType: alertDecisions.eventType,
        monitorId: alertDecisions.monitorId,
        groupId: alertDecisions.groupId,
        severity: alertDecisions.severity,
      })
      .from(alertFollowUps)
      .innerJoin(alertDecisions, eq(alertDecisions.id, alertFollowUps.decisionId))
      .where(
        and(
          eq(alertFollowUps.state, 'pending'),
          lte(alertFollowUps.deadlineAt, now),
          lte(alertFollowUps.nextAttemptAt, now),
          eq(alertFollowUps.id, latest),
        ),
      )
      .orderBy(alertFollowUps.deadlineAt, alertFollowUps.id)
      .limit(100)
      .all()
      .map((row) => followUpRow.parse(row));
    for (const item of rows) {
      database
        .update(alertFollowUps)
        .set({ state: 'skipped', reason: 'Superseded by a later step' })
        .where(
          and(
            eq(alertFollowUps.decisionId, item.decisionId),
            eq(alertFollowUps.channelId, item.channelId),
            eq(alertFollowUps.state, 'pending'),
            lte(alertFollowUps.deadlineAt, now),
            ne(alertFollowUps.id, item.id),
          ),
        )
        .run();
      processStep(db, item, now);
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

export function nextAlertFollowUp(db: DatabaseSync): number | undefined {
  const row = syncDatabase(db)
    .select({ at: min(alertFollowUps.nextAttemptAt) })
    .from(alertFollowUps)
    .where(eq(alertFollowUps.state, 'pending'))
    .get()!;
  return row.at ?? undefined;
}
