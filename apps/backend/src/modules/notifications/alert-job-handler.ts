import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { and, desc, eq, exists, isNull, notExists, or, sql } from 'drizzle-orm';
import {
  alertDecisions,
  alertDeliveryAttempts,
  alertDeliveryJobs,
  alertFollowUps,
  alertGroupMembers,
  alertIncidentAcknowledgements,
  alertMeasurementAcknowledgements,
  measurementIncidents,
  serviceIncidents,
  services,
  syncDatabase,
} from '@homora/db';
import type { NotificationChannel } from './notification-channels.js';
import { matchesAlertSelector } from './alert-routing.js';
import { createAlertControlsStore } from './alert-controls-store.js';
import { nextNotificationWindow } from './alert-schedule.js';
import { recoveryIsObsolete, retryIsCurrent } from './alert-current-state.js';
import { readAlertGroupSummary, groupSilence } from './alert-group-summary.js';
import {
  createAlertDeliveryStore,
  DELIVERY_MAX_ATTEMPTS,
  DELIVERY_MAX_AGE_MS,
  type DeliveryJob,
} from './alert-delivery-store.js';
import {
  createNotificationTransport,
  type NotificationCredentials,
} from './notification-transport.js';

type JobContext = {
  db: DatabaseSync;
  jobs: ReturnType<typeof createAlertDeliveryStore>;
  row: (id: number) => NotificationChannel | undefined;
  credentials: (channel: NotificationChannel) => NotificationCredentials;
  attempt: ReturnType<typeof createNotificationTransport>;
  retryBaseDelayMs: number;
  random: () => number;
};

export async function deliverAlertJob(
  context: JobContext,
  job: DeliveryJob,
): Promise<number | undefined> {
  const { db, jobs, row, credentials, attempt, retryBaseDelayMs, random } = context;
  const controls = createAlertControlsStore(db);
  const channel = row(job.channelId);
  if (
    job.kind === 'retry' &&
    (job.decisionId === null || !retryIsCurrent(db, job.decisionId, job.groupId))
  ) {
    jobs.finish(job, Date.now(), 'cancelled', 'State changed before notification window');
    return;
  }
  if (!channel || !channel.enabled) {
    jobs.finish(job, Date.now(), 'cancelled', 'Channel unavailable');
    return;
  }
  if (job.followUpId !== null) {
    const database = syncDatabase(db);
    const service = database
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
    const measurement = database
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
    const eligible = database
      .select({ id: alertFollowUps.id })
      .from(alertFollowUps)
      .where(
        and(
          eq(alertFollowUps.id, job.followUpId),
          eq(alertFollowUps.state, 'queued'),
          or(exists(service), exists(measurement)),
        ),
      )
      .get();
    if (!eligible) {
      jobs.finish(job, Date.now(), 'cancelled', 'Incident closed or acknowledged');
      return;
    }
  }
  let event = job.event;
  if (job.decisionId !== null) {
    const link = z
      .object({
        openingId: z.number().nullable(),
        monitorId: z.number().nullable(),
        groupId: z.number().nullable(),
        eventType: z.string(),
        severity: z.enum(['info', 'warning', 'critical']),
      })
      .parse(
        syncDatabase(db)
          .select({
            openingId: alertDecisions.openingDecisionId,
            monitorId: alertDecisions.monitorId,
            groupId: alertDecisions.groupId,
            eventType: alertDecisions.eventType,
            severity: alertDecisions.severity,
          })
          .from(alertDecisions)
          .where(eq(alertDecisions.id, job.decisionId))
          .get(),
      );
    const activeSilence =
      job.groupId === null
        ? controls
            .activeSilences(Date.now())
            .find(({ selector }) => matchesAlertSelector(selector, link))
        : groupSilence(db, job.groupId, Date.now());
    if (activeSilence) {
      jobs.finish(
        job,
        Date.now(),
        'cancelled',
        'Silenced before delivery',
        undefined,
        activeSilence.id,
      );
      return;
    }
    if (
      link.openingId === null &&
      event.event === 'up' &&
      (event.agent?.incidentId !== undefined ||
        event.measurement !== undefined ||
        event.producer !== undefined)
    ) {
      jobs.finish(job, Date.now(), 'cancelled', 'Opening not recorded');
      return;
    }
    if (link.openingId !== null) {
      const previous = z
        .object({ state: z.string(), uncertain: z.number() })
        .optional()
        .parse(
          syncDatabase(db)
            .select({
              state: alertDeliveryJobs.state,
              uncertain: sql<number>`exists ${syncDatabase(db)
                .select({ id: alertDeliveryAttempts.id })
                .from(alertDeliveryAttempts)
                .where(
                  and(
                    eq(alertDeliveryAttempts.jobId, alertDeliveryJobs.id),
                    eq(alertDeliveryAttempts.result, 'uncertain'),
                  ),
                )}`,
            })
            .from(alertDeliveryJobs)
            .where(
              and(
                or(
                  eq(alertDeliveryJobs.decisionId, link.openingId),
                  exists(
                    syncDatabase(db)
                      .select({ id: alertGroupMembers.groupId })
                      .from(alertGroupMembers)
                      .where(
                        and(
                          eq(alertGroupMembers.groupId, alertDeliveryJobs.groupId),
                          eq(alertGroupMembers.decisionId, link.openingId),
                        ),
                      ),
                  ),
                ),
                eq(alertDeliveryJobs.channelId, job.channelId),
              ),
            )
            .orderBy(desc(alertDeliveryJobs.id))
            .limit(1)
            .get(),
        );
      if (
        !previous ||
        (previous.state !== 'accepted' && previous.state !== 'uncertain' && !previous.uncertain)
      ) {
        jobs.finish(job, Date.now(), 'cancelled', 'Opening not delivered');
        return;
      }
      if (previous.state !== 'accepted') event = { ...event, openingUncertain: true };
    }
  }
  const currentTime = Date.now();
  const dueAt = nextNotificationWindow(job.schedule, currentTime);
  if (dueAt > currentTime) {
    jobs.defer(job, dueAt);
    return;
  }
  if (recoveryIsObsolete(db, event)) {
    jobs.finish(job, currentTime, 'cancelled', 'State changed before notification window');
    return;
  }
  const service = z
    .object({ url: z.string() })
    .optional()
    .parse(
      syncDatabase(db)
        .select({ url: services.url })
        .from(services)
        .where(eq(services.id, job.event.service.id))
        .get(),
    );
  const group = job.groupId === null ? undefined : readAlertGroupSummary(db, job.groupId);
  const failed = await attempt(channel, event, service?.url ?? '', group);
  const now = Date.now();
  const retry =
    failed !== null &&
    failed.retryable &&
    job.attempts < DELIVERY_MAX_ATTEMPTS &&
    now - job.firstAttemptAt < DELIVERY_MAX_AGE_MS;
  const backoff = Math.round(retryBaseDelayMs * 2 ** (job.attempts - 1) * (0.8 + 0.4 * random()));
  let signedWebhookDelay = 0;
  if (retry && channel.type === 'webhook') {
    try {
      if (credentials(channel).signingSecret) signedWebhookDelay = 1000 - (now % 1000);
    } catch {
      // Record a failed attempt even when the vault is unavailable.
    }
  }
  const delay = Math.max(backoff, signedWebhookDelay, failed?.retryAfterMs ?? 0);
  const retryAt =
    retry && now + delay <= job.firstAttemptAt + DELIVERY_MAX_AGE_MS ? now + delay : undefined;
  jobs.finish(job, now, failed ? 'failed' : 'accepted', failed?.message ?? null, retryAt);
  if (retryAt !== undefined) return delay;
  return undefined;
}
