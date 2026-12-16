import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { and, desc, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import {
  alertDecisions,
  alertGroupMembers,
  measurementIncidents,
  notificationStates,
  serviceIncidents,
  syncDatabase,
} from '@homora/db';
import type { NotificationEvent } from '../notification-transitions.js';
import { notificationEventSchema } from './alert-event-schema.js';

/** A delayed recovery is obsolete once the same monitor is down again. */
export function recoveryIsObsolete(db: DatabaseSync, event: NotificationEvent): boolean {
  if (event.event === 'reported-resolved') {
    return Boolean(
      syncDatabase(db)
        .select({ id: serviceIncidents.id })
        .from(serviceIncidents)
        .where(
          and(
            eq(serviceIncidents.serviceId, event.service.id),
            eq(serviceIncidents.origin, 'manual'),
            isNull(serviceIncidents.endedAt),
          ),
        )
        .get(),
    );
  }
  if (event.event !== 'up') return false;
  if (event.agent || event.measurement) {
    const incidentId = event.agent?.incidentId ?? event.measurement?.incidentId;
    if (incidentId === undefined) return false;
    const old = alias(measurementIncidents, 'old');
    return Boolean(
      syncDatabase(db)
        .select({ id: measurementIncidents.id })
        .from(measurementIncidents)
        .innerJoin(old, sql`${measurementIncidents.sourceId} is ${old.sourceId}`)
        .where(
          and(
            eq(old.id, incidentId),
            isNull(measurementIncidents.endedAt),
            ne(measurementIncidents.id, old.id),
          ),
        )
        .get(),
    );
  }
  const row = z
    .object({ state: z.string() })
    .optional()
    .parse(
      syncDatabase(db)
        .select({ state: notificationStates.state })
        .from(notificationStates)
        .where(eq(notificationStates.serviceId, event.service.id))
        .get(),
    );
  if (!row) return false;
  try {
    return (
      z.object({ status: z.string() }).parse(JSON.parse(row.state) as unknown).status ===
      'unavailable'
    );
  } catch {
    return false;
  }
}

/** A manual retry is meaningful only while every represented transition is still current. */
export function retryIsCurrent(
  db: DatabaseSync,
  decisionId: number,
  groupId: number | null,
): boolean {
  const database = syncDatabase(db);
  const fields = {
    id: alertDecisions.id,
    event: alertDecisions.event,
    eventType: alertDecisions.eventType,
    monitorId: alertDecisions.monitorId,
  };
  const rows =
    groupId === null
      ? database.select(fields).from(alertDecisions).where(eq(alertDecisions.id, decisionId)).all()
      : database
          .select(fields)
          .from(alertGroupMembers)
          .innerJoin(alertDecisions, eq(alertDecisions.id, alertGroupMembers.decisionId))
          .where(eq(alertGroupMembers.groupId, groupId))
          .all();
  if (rows.length === 0) return false;
  return rows.every((raw) => retryDecisionIsCurrent(db, raw));
}

function retryDecisionIsCurrent(db: DatabaseSync, raw: unknown): boolean {
  const schema = z.object({
    id: z.number(),
    event: z.string(),
    eventType: z.string(),
    monitorId: z.number().nullable(),
  });
  const row = schema.parse(raw);
  const event = notificationEventSchema.parse(JSON.parse(row.event) as unknown);
  if (
    (event.event === 'up' || event.event === 'reported-resolved') &&
    recoveryIsObsolete(db, event)
  )
    return false;
  if (event.event === 'down' && (event.agent || event.measurement)) {
    const id = event.agent?.incidentId ?? event.measurement?.incidentId;
    return (
      id !== undefined &&
      Boolean(
        syncDatabase(db)
          .select({ id: measurementIncidents.id })
          .from(measurementIncidents)
          .where(and(eq(measurementIncidents.id, id), isNull(measurementIncidents.endedAt)))
          .get(),
      )
    );
  }
  if (row.monitorId === null) return event.event === 'up';
  return monitorRetryIsCurrent(db, { ...row, monitorId: row.monitorId }, event);
}

function monitorRetryIsCurrent(
  db: DatabaseSync,
  row: { id: number; eventType: string; monitorId: number },
  event: NotificationEvent,
): boolean {
  const types =
    row.eventType === 'down' || row.eventType === 'up'
      ? ['down', 'up']
      : ['reported', 'reported-resolved'];
  const latest = syncDatabase(db)
    .select({ id: alertDecisions.id })
    .from(alertDecisions)
    .where(
      and(eq(alertDecisions.monitorId, row.monitorId), inArray(alertDecisions.eventType, types)),
    )
    .orderBy(desc(alertDecisions.id))
    .limit(1)
    .get();
  if (latest?.id !== row.id) return false;
  if (event.event === 'reported')
    return Boolean(
      syncDatabase(db)
        .select({ id: serviceIncidents.id })
        .from(serviceIncidents)
        .where(
          and(
            eq(serviceIncidents.serviceId, row.monitorId),
            eq(serviceIncidents.origin, 'manual'),
            isNull(serviceIncidents.endedAt),
          ),
        )
        .get(),
    );
  if (event.event === 'down') {
    const saved = syncDatabase(db)
      .select({ state: notificationStates.state })
      .from(notificationStates)
      .where(eq(notificationStates.serviceId, row.monitorId))
      .get();
    try {
      return (
        typeof saved?.state === 'string' &&
        z.object({ status: z.literal('unavailable') }).safeParse(JSON.parse(saved.state) as unknown)
          .success
      );
    } catch {
      return false;
    }
  }
  return true;
}
