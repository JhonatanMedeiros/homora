import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { and, eq, exists, isNull, notExists, or } from 'drizzle-orm';
import {
  alertDeliveryJobs,
  alertFollowUps,
  alertIncidentAcknowledgements,
  alertMeasurementAcknowledgements,
  auditEvents,
  measurementIncidents,
  notificationChannels,
  serviceIncidents,
  syncDatabase,
} from '@homora/db';
import { alertScheduleSchema } from '@homora/contracts';
import {
  createAlertDeliveryStore,
  notificationEventSchema,
  readAlertRestorePause,
} from './alert-delivery-store.js';
import { retryIsCurrent } from './alert-current-state.js';
import { nextNotificationWindow } from './alert-schedule.js';

const rowSchema = z.object({
  channelId: z.number(),
  event: z.string(),
  state: z.string(),
  kind: z.string(),
  decisionId: z.number().nullable(),
  groupId: z.number().nullable(),
  followUpId: z.number().nullable(),
  schedule: z.string().nullable(),
});
type Writer = { actor: string; ipAddress: string };

function retryEligible(db: DatabaseSync, id: number, job: z.infer<typeof rowSchema>): boolean {
  const database = syncDatabase(db);
  const duplicate = database
    .select({ id: auditEvents.id })
    .from(auditEvents)
    .where(and(eq(auditEvents.action, 'alert-delivery-retry'), eq(auditEvents.detail, String(id))))
    .get();
  const channel = database
    .select({ id: notificationChannels.id })
    .from(notificationChannels)
    .where(and(eq(notificationChannels.id, job.channelId), eq(notificationChannels.enabled, true)))
    .get();
  return (
    !readAlertRestorePause(db) &&
    !duplicate &&
    Boolean(channel) &&
    job.kind !== 'test' &&
    job.state === 'failed' &&
    job.decisionId !== null &&
    retryIsCurrent(db, job.decisionId, job.groupId)
  );
}

function queueFollowUp(db: DatabaseSync, id: number): boolean {
  const database = syncDatabase(db);
  const serviceOpen = database
    .select({ id: serviceIncidents.id })
    .from(serviceIncidents)
    .where(
      and(
        eq(serviceIncidents.id, alertFollowUps.incidentId),
        isNull(serviceIncidents.endedAt),
        notExists(
          database
            .select({ id: alertIncidentAcknowledgements.incidentId })
            .from(alertIncidentAcknowledgements)
            .where(eq(alertIncidentAcknowledgements.incidentId, serviceIncidents.id)),
        ),
      ),
    );
  const measurementOpen = database
    .select({ id: measurementIncidents.id })
    .from(measurementIncidents)
    .where(
      and(
        eq(measurementIncidents.id, alertFollowUps.measurementIncidentId),
        isNull(measurementIncidents.endedAt),
        notExists(
          database
            .select({ id: alertMeasurementAcknowledgements.incidentId })
            .from(alertMeasurementAcknowledgements)
            .where(eq(alertMeasurementAcknowledgements.incidentId, measurementIncidents.id)),
        ),
      ),
    );
  return Boolean(
    database
      .update(alertFollowUps)
      .set({ state: 'queued', reason: null })
      .where(
        and(
          eq(alertFollowUps.id, id),
          eq(alertFollowUps.state, 'failed'),
          or(exists(serviceOpen), exists(measurementOpen)),
        ),
      )
      .run().changes,
  );
}

/** A new job retains the original decision and attempts; one source job can be retried once. */
export function retryAlertDelivery(db: DatabaseSync, id: number, writer: Writer, now: number) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const raw = syncDatabase(db)
      .select()
      .from(alertDeliveryJobs)
      .where(eq(alertDeliveryJobs.id, id))
      .get();
    if (!raw) {
      db.exec('ROLLBACK');
      return { status: 'missing' as const };
    }
    const job = rowSchema.parse(raw);
    if (!retryEligible(db, id, job) || job.decisionId === null) {
      db.exec('ROLLBACK');
      return { status: 'ineligible' as const };
    }
    if (job.followUpId !== null && !queueFollowUp(db, job.followUpId)) {
      db.exec('ROLLBACK');
      return { status: 'ineligible' as const };
    }
    const event = notificationEventSchema.parse(JSON.parse(job.event) as unknown);
    const schedule =
      job.schedule === null ? null : alertScheduleSchema.parse(JSON.parse(job.schedule) as unknown);
    const created = createAlertDeliveryStore(db).enqueue(
      job.channelId,
      event,
      now,
      job.decisionId,
      nextNotificationWindow(schedule, now),
      schedule,
      job.groupId,
      job.followUpId,
    );
    syncDatabase(db)
      .update(alertDeliveryJobs)
      .set({ kind: 'retry' })
      .where(eq(alertDeliveryJobs.id, created))
      .run();
    syncDatabase(db)
      .insert(auditEvents)
      .values({
        actor: writer.actor,
        action: 'alert-delivery-retry',
        result: 'ok',
        createdAt: now,
        detail: String(id),
        ipAddress: writer.ipAddress.slice(0, 64),
      })
      .run();
    db.exec('COMMIT');
    return { status: 'queued' as const, id: created };
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
