import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { and, desc, eq, gt, sql } from 'drizzle-orm';
import {
  alertDecisions,
  alertDeliveryJobs,
  services,
  serviceGroups,
  syncDatabase,
} from '@homora/db';
import { createAlertRoutingStore } from './routing/index.js';
import { createAlertControlsStore } from './controls/index.js';
import { createAlertDeliveryStore, recordAlertSource } from './delivery/index.js';
import { enabledChannels } from './channels/index.js';
import {
  matchesAlertSelector,
  routeAlert,
  type AlertRoutingEvent,
  type AlertRoutingRule,
} from './routing/index.js';
import { nextNotificationWindow } from './scheduling/index.js';
import type { NotificationEvent } from './notification-transitions.js';
import { joinAlertGroup } from './groups/index.js';
import { scheduleAlertFollowUps } from './alert-follow-ups.js';

function eventContext(db: DatabaseSync, event: NotificationEvent): AlertRoutingEvent {
  const isAgent = 'agent' in event && event.agent !== undefined;
  const isMeasurement = 'measurement' in event && event.measurement !== undefined;
  const producer = 'producer' in event ? event.producer : undefined;
  const group =
    isAgent || isMeasurement
      ? undefined
      : z
          .object({ id: z.number() })
          .optional()
          .parse(
            syncDatabase(db)
              .select({ id: serviceGroups.id })
              .from(services)
              .innerJoin(serviceGroups, eq(serviceGroups.name, services.category))
              .where(eq(services.id, event.service.id))
              .get(),
          );
  return {
    monitorId:
      isAgent || isMeasurement || (producer && event.service.id === 0) ? null : event.service.id,
    groupId: group?.id ?? null,
    eventType: producer
      ? `source:${producer.name}:${event.event}`
      : isAgent
        ? `agent-${event.event}`
        : isMeasurement
          ? `measurement-${event.event}`
          : event.event,
    severity:
      producer?.severity ??
      (event.event === 'down' ? 'critical' : event.event === 'reported' ? 'warning' : 'info'),
  };
}

function producerOpening(
  db: DatabaseSync,
  producer: NonNullable<import('./notification-transitions.js').CheckNotificationEvent['producer']>,
) {
  return (
    z
      .object({ id: z.number() })
      .optional()
      .parse(
        syncDatabase(db)
          .select({ id: alertDecisions.id })
          .from(alertDecisions)
          .where(
            and(
              eq(alertDecisions.eventType, `source:${producer.name}:down`),
              sql`json_extract(${alertDecisions.event}, '$.producer.sourceId') = ${producer.sourceId}`,
              sql`json_extract(${alertDecisions.event}, '$.producer.incidentKey') = ${producer.incidentKey}`,
            ),
          )
          .orderBy(desc(alertDecisions.id))
          .limit(1)
          .get(),
      )?.id ?? null
  );
}

function openingDecision(db: DatabaseSync, event: NotificationEvent, monitorId: number | null) {
  if (event.event === 'up' && event.producer) return producerOpening(db, event.producer);
  if (event.event === 'up' && event.measurement) {
    return (
      z
        .object({ id: z.number() })
        .optional()
        .parse(
          syncDatabase(db)
            .select({ id: alertDecisions.id })
            .from(alertDecisions)
            .where(
              and(
                eq(alertDecisions.eventType, 'measurement-down'),
                sql`json_extract(${alertDecisions.event}, '$.measurement.incidentId') = ${event.measurement.incidentId}`,
              ),
            )
            .orderBy(desc(alertDecisions.id))
            .limit(1)
            .get(),
        )?.id ?? null
    );
  }
  if (event.event === 'up' && event.agent?.incidentId !== undefined) {
    return (
      z
        .object({ id: z.number() })
        .optional()
        .parse(
          syncDatabase(db)
            .select({ id: alertDecisions.id })
            .from(alertDecisions)
            .where(
              and(
                eq(alertDecisions.eventType, 'agent-down'),
                sql`json_extract(${alertDecisions.event}, '$.agent.incidentId') = ${event.agent.incidentId}`,
              ),
            )
            .orderBy(desc(alertDecisions.id))
            .limit(1)
            .get(),
        )?.id ?? null
    );
  }
  const type =
    event.event === 'up' ? 'down' : event.event === 'reported-resolved' ? 'reported' : null;
  if (type === null || monitorId === null) return null;
  return (
    z
      .object({ id: z.number() })
      .optional()
      .parse(
        syncDatabase(db)
          .select({ id: alertDecisions.id })
          .from(alertDecisions)
          .where(and(eq(alertDecisions.monitorId, monitorId), eq(alertDecisions.eventType, type)))
          .orderBy(desc(alertDecisions.id))
          .limit(1)
          .get(),
      )?.id ?? null
  );
}

function enqueueChannels(
  db: DatabaseSync,
  event: NotificationEvent,
  decisionId: number,
  openingId: number | null,
  channelIds: number[],
  rule: AlertRoutingRule | undefined,
  context: AlertRoutingEvent,
  now: number,
) {
  const jobs = createAlertDeliveryStore(db);
  const schedule = rule?.schedule;
  for (const channelId of channelIds) {
    const group = rule
      ? joinAlertGroup(db, { channelId, rule, context, event, decisionId, openingId, now })
      : null;
    if (group && !group.created) continue;
    const dueAt = nextNotificationWindow(schedule, group?.closesAt ?? now);
    const cancelled =
      openingId !== null &&
      syncDatabase(db)
        .update(alertDeliveryJobs)
        .set({
          state: 'cancelled',
          finishedAt: now,
          lastError: 'Recovered before notification window',
        })
        .where(
          and(
            eq(alertDeliveryJobs.decisionId, openingId),
            eq(alertDeliveryJobs.channelId, channelId),
            eq(alertDeliveryJobs.state, 'pending'),
            eq(alertDeliveryJobs.attempts, 0),
            gt(alertDeliveryJobs.dueAt, now),
          ),
        )
        .run().changes > 0;
    const jobId = jobs.enqueue(
      channelId,
      event,
      now,
      decisionId,
      dueAt,
      schedule ?? null,
      group?.id ?? null,
    );
    if (cancelled)
      syncDatabase(db)
        .update(alertDeliveryJobs)
        .set({ state: 'cancelled', finishedAt: now, lastError: 'Opening not delivered' })
        .where(eq(alertDeliveryJobs.id, jobId))
        .run();
  }
}

/** Caller owns the transaction committing the source transition. */
export function enqueueAlertEvents(db: DatabaseSync, events: NotificationEvent[], now: number) {
  const channels = enabledChannels(db).map(({ id }) => id);
  const rules = createAlertRoutingStore(db).list();
  const silences = createAlertControlsStore(db).activeSilences(now);
  for (const event of events) {
    if (!recordAlertSource(db, event, now)) continue;
    const context = eventContext(db, event);
    const decision = routeAlert(context, rules, channels);
    const silence = silences.find(({ selector }) => matchesAlertSelector(selector, context));
    const outcome = silence
      ? 'suppressed'
      : decision.discarded
        ? 'discarded'
        : decision.channelIds.length === 0
          ? 'no-channels'
          : 'routed';
    const openingId = openingDecision(db, event, context.monitorId);
    const saved = syncDatabase(db)
      .insert(alertDecisions)
      .values({
        event: JSON.stringify(event),
        eventType: context.eventType,
        severity: context.severity,
        monitorId: context.monitorId,
        groupId: context.groupId,
        ruleId: decision.ruleId,
        silenceId: silence?.id ?? null,
        openingDecisionId: openingId,
        outcome,
        createdAt: now,
      })
      .run();
    const matchedRule = rules.find((rule) => rule.id === decision.ruleId);
    scheduleAlertFollowUps(db, matchedRule, Number(saved.lastInsertRowid), context, event, now);
    if (!silence)
      enqueueChannels(
        db,
        event,
        Number(saved.lastInsertRowid),
        openingId,
        decision.channelIds,
        matchedRule,
        context,
        now,
      );
  }
}
