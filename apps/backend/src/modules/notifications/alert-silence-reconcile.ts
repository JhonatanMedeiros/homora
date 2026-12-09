import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { and, desc, eq, exists, inArray, isNotNull, isNull, or, sql } from 'drizzle-orm';
import {
  alertDecisions,
  alertDeliveryJobs,
  alertGroupMembers,
  alertSilences,
  measurementIncidents,
  notificationStates,
  serviceIncidents,
  syncDatabase,
} from '@homora/db';
import { createAlertControlsStore } from './alert-controls-store.js';
import { createAlertRoutingStore } from './alert-routing-store.js';
import { createAlertDeliveryStore, notificationEventSchema } from './alert-delivery-store.js';
import { enabledChannels } from './notification-channels.js';
import { matchesAlertSelector, routeAlert } from './alert-routing.js';
import { nextNotificationWindow } from './alert-schedule.js';
import { groupSilence, joinAlertGroup } from './alert-groups.js';

const decisionRow = z.object({
  id: z.number(),
  event: z.string(),
  eventType: z.enum(['down', 'reported', 'agent-down', 'measurement-down']),
  severity: z.enum(['info', 'warning', 'critical']),
  monitorId: z.number().nullable(),
  groupId: z.number().nullable(),
  outcome: z.string(),
  resumedAt: z.number().nullable(),
});
const channelRow = z.object({ channelId: z.number() });
const numberRow = z.object({ id: z.number() });

function isCurrentOpen(db: DatabaseSync, decision: z.infer<typeof decisionRow>): boolean {
  if (decision.eventType === 'agent-down' || decision.eventType === 'measurement-down') {
    const parsed = notificationEventSchema.safeParse(JSON.parse(decision.event) as unknown);
    if (
      !parsed.success ||
      parsed.data.event !== 'down' ||
      (parsed.data.agent?.incidentId ?? parsed.data.measurement?.incidentId) === undefined
    )
      return false;
    return Boolean(
      syncDatabase(db)
        .select({ id: measurementIncidents.id })
        .from(measurementIncidents)
        .where(
          and(
            eq(
              measurementIncidents.id,
              parsed.data.agent?.incidentId ?? parsed.data.measurement!.incidentId!,
            ),
            isNull(measurementIncidents.endedAt),
          ),
        )
        .get(),
    );
  }
  const pair = decision.eventType === 'down' ? ['down', 'up'] : ['reported', 'reported-resolved'];
  const latest = numberRow.optional().parse(
    decision.monitorId === null
      ? undefined
      : syncDatabase(db)
          .select({ id: alertDecisions.id })
          .from(alertDecisions)
          .where(
            and(
              eq(alertDecisions.monitorId, decision.monitorId),
              inArray(alertDecisions.eventType, pair),
            ),
          )
          .orderBy(desc(alertDecisions.id))
          .limit(1)
          .get(),
  );
  if (latest?.id !== decision.id) return false;
  if (decision.eventType === 'reported')
    return (
      decision.monitorId !== null &&
      Boolean(
        syncDatabase(db)
          .select({ id: serviceIncidents.id })
          .from(serviceIncidents)
          .where(
            and(
              eq(serviceIncidents.serviceId, decision.monitorId),
              eq(serviceIncidents.origin, 'manual'),
              isNull(serviceIncidents.endedAt),
            ),
          )
          .get(),
      )
    );
  const saved = z
    .object({ state: z.string() })
    .optional()
    .parse(
      decision.monitorId === null
        ? undefined
        : syncDatabase(db)
            .select({ state: notificationStates.state })
            .from(notificationStates)
            .where(eq(notificationStates.serviceId, decision.monitorId))
            .get(),
    );
  if (!saved) return false;
  try {
    const state = z
      .object({ status: z.literal('unavailable'), notifiedDown: z.literal(true) })
      .safeParse(JSON.parse(saved.state) as unknown);
    return state.success;
  } catch {
    return false;
  }
}

function reconciliationCandidates(db: DatabaseSync) {
  const database = syncDatabase(db);
  const jobs = database
    .select({ id: alertDeliveryJobs.id })
    .from(alertDeliveryJobs)
    .where(
      and(
        eq(alertDeliveryJobs.decisionId, alertDecisions.id),
        isNull(alertDeliveryJobs.groupId),
        isNotNull(alertDeliveryJobs.silencedBy),
        isNull(alertDeliveryJobs.resumedAt),
      ),
    );
  return database
    .select()
    .from(alertDecisions)
    .where(
      and(
        or(
          and(
            isNotNull(alertDecisions.monitorId),
            inArray(alertDecisions.eventType, ['down', 'reported']),
          ),
          inArray(alertDecisions.eventType, ['agent-down', 'measurement-down']),
        ),
        or(
          and(eq(alertDecisions.outcome, 'suppressed'), isNull(alertDecisions.resumedAt)),
          exists(jobs),
        ),
      ),
    )
    .orderBy(alertDecisions.id)
    .limit(100)
    .all()
    .map((row) => decisionRow.parse(row));
}

function markReconciled(db: DatabaseSync, id: number, now: number) {
  const database = syncDatabase(db);
  database
    .update(alertDecisions)
    .set({ resumedAt: sql`coalesce(${alertDecisions.resumedAt}, ${now})` })
    .where(eq(alertDecisions.id, id))
    .run();
  database
    .update(alertDeliveryJobs)
    .set({ resumedAt: now })
    .where(
      and(
        eq(alertDeliveryJobs.decisionId, id),
        isNotNull(alertDeliveryJobs.silencedBy),
        isNull(alertDeliveryJobs.resumedAt),
      ),
    )
    .run();
}

function groupCandidates(db: DatabaseSync, groupId: number) {
  return syncDatabase(db)
    .select({
      id: alertDecisions.id,
      event: alertDecisions.event,
      eventType: alertDecisions.eventType,
      severity: alertDecisions.severity,
      monitorId: alertDecisions.monitorId,
      groupId: alertDecisions.groupId,
      outcome: alertDecisions.outcome,
      resumedAt: alertDecisions.resumedAt,
    })
    .from(alertGroupMembers)
    .innerJoin(alertDecisions, eq(alertDecisions.id, alertGroupMembers.decisionId))
    .where(
      and(
        eq(alertGroupMembers.groupId, groupId),
        isNotNull(alertDecisions.monitorId),
        inArray(alertDecisions.eventType, ['down', 'reported']),
      ),
    )
    .orderBy(alertDecisions.id)
    .all()
    .map((row) => decisionRow.parse(row));
}

function reconcileGroupJob(
  db: DatabaseSync,
  job: { id: number; groupId: number; channelId: number },
  now: number,
) {
  if (groupSilence(db, job.groupId, now)) return;
  const rows = groupCandidates(db, job.groupId);
  const channels = enabledChannels(db).map(({ id }) => id);
  const rules = createAlertRoutingStore(db).list();
  const jobs = createAlertDeliveryStore(db);
  for (const decision of rows) {
    if (!isCurrentOpen(db, decision)) continue;
    const context = {
      monitorId: decision.monitorId,
      groupId: decision.groupId,
      eventType: decision.eventType,
      severity: decision.severity,
    };
    const route = routeAlert(context, rules, channels);
    if (!route.channelIds.includes(job.channelId)) continue;
    const rule = rules.find((candidate) => candidate.id === route.ruleId);
    const event = notificationEventSchema.parse(JSON.parse(decision.event) as unknown);
    const group = rule
      ? joinAlertGroup(db, {
          channelId: job.channelId,
          rule,
          context,
          event,
          decisionId: decision.id,
          openingId: null,
          now,
        })
      : null;
    if (group && !group.created) continue;
    const schedule = rule?.schedule ?? null;
    jobs.enqueue(
      job.channelId,
      event,
      now,
      decision.id,
      nextNotificationWindow(schedule, group?.closesAt ?? now),
      schedule,
      group?.id ?? null,
    );
  }
  syncDatabase(db)
    .update(alertDeliveryJobs)
    .set({ resumedAt: now })
    .where(and(eq(alertDeliveryJobs.id, job.id), isNull(alertDeliveryJobs.resumedAt)))
    .run();
}

function reconcileGroupJobs(db: DatabaseSync, now: number) {
  const schema = z.object({ id: z.number(), groupId: z.number(), channelId: z.number() });
  const jobs = syncDatabase(db)
    .select({
      id: alertDeliveryJobs.id,
      groupId: alertDeliveryJobs.groupId,
      channelId: alertDeliveryJobs.channelId,
    })
    .from(alertDeliveryJobs)
    .where(
      and(
        isNotNull(alertDeliveryJobs.groupId),
        isNotNull(alertDeliveryJobs.silencedBy),
        isNull(alertDeliveryJobs.resumedAt),
      ),
    )
    .orderBy(alertDeliveryJobs.id)
    .limit(100)
    .all();
  for (const job of jobs) reconcileGroupJob(db, schema.parse(job), now);
}

/** Reconciles only still-open, latest incidents; no accumulated events are replayed. */
export function reconcileSilencedAlerts(db: DatabaseSync, now: number) {
  const controls = createAlertControlsStore(db);
  const routing = createAlertRoutingStore(db);
  const jobs = createAlertDeliveryStore(db);
  db.exec('BEGIN IMMEDIATE');
  try {
    reconcileGroupJobs(db, now);
    const candidates = reconciliationCandidates(db);
    const silences = controls.activeSilences(now);
    const channels = enabledChannels(db).map(({ id }) => id);
    const rules = routing.list();
    for (const decision of candidates) {
      const context = {
        monitorId: decision.monitorId,
        groupId: decision.groupId,
        eventType: decision.eventType,
        severity: decision.severity,
      };
      if (silences.some(({ selector }) => matchesAlertSelector(selector, context))) continue;
      if (isCurrentOpen(db, decision)) {
        const route = routeAlert(context, rules, channels);
        const eligible = route.channelIds;
        const schedule = rules.find((rule) => rule.id === route.ruleId)?.schedule ?? null;
        const dueAt = nextNotificationWindow(schedule, now);
        const waiting =
          decision.outcome === 'suppressed' && decision.resumedAt === null
            ? eligible
            : syncDatabase(db)
                .selectDistinct({ channelId: alertDeliveryJobs.channelId })
                .from(alertDeliveryJobs)
                .where(
                  and(
                    eq(alertDeliveryJobs.decisionId, decision.id),
                    isNotNull(alertDeliveryJobs.silencedBy),
                    isNull(alertDeliveryJobs.resumedAt),
                  ),
                )
                .all()
                .map((row) => channelRow.parse(row).channelId)
                .filter((id) => eligible.includes(id));
        const event = notificationEventSchema.parse(JSON.parse(decision.event) as unknown);
        for (const channelId of waiting)
          jobs.enqueue(channelId, event, now, decision.id, dueAt, schedule);
      }
      markReconciled(db, decision.id, now);
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

/** Future wake-up survives restart; callers can poll slowly if overlapping silences remain. */
export function nextSilenceReconciliation(db: DatabaseSync): number | undefined {
  const database = syncDatabase(db);
  const eligible = or(
    and(
      isNotNull(alertDecisions.monitorId),
      inArray(alertDecisions.eventType, ['down', 'reported']),
    ),
    inArray(alertDecisions.eventType, ['agent-down', 'measurement-down']),
  );
  const at = sql<number>`coalesce(${alertSilences.cancelledAt}, ${alertSilences.endsAt})`;
  const first = database
    .select({ at: sql<number>`min(${at})` })
    .from(alertDecisions)
    .innerJoin(alertSilences, eq(alertSilences.id, alertDecisions.silenceId))
    .where(
      and(eq(alertDecisions.outcome, 'suppressed'), isNull(alertDecisions.resumedAt), eligible),
    )
    .get()?.at;
  const second = database
    .select({ at: sql<number>`min(${at})` })
    .from(alertDeliveryJobs)
    .innerJoin(alertSilences, eq(alertSilences.id, alertDeliveryJobs.silencedBy))
    .innerJoin(alertDecisions, eq(alertDecisions.id, alertDeliveryJobs.decisionId))
    .where(and(isNull(alertDeliveryJobs.resumedAt), eligible))
    .get()?.at;
  const times = [first, second].filter(
    (value): value is number => value !== null && value !== undefined,
  );
  return times.length > 0 ? Math.min(...times) : undefined;
}

export { nextAlertFollowUp, reconcileAlertFollowUps } from './alert-follow-ups.js';
