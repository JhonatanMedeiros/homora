import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { and, desc, eq, gt, sql } from 'drizzle-orm';
import {
  alertDecisions,
  alertDeliveryJobs,
  alertGroupMembers,
  alertGroups,
  syncDatabase,
} from '@homora/db';
import type { AlertRoutingRule } from '@homora/contracts';
import { matchesAlertSelector, type AlertRoutingEvent } from './alert-routing.js';
import { createAlertControlsStore } from './alert-controls-store.js';
import type { NotificationEvent } from './notification-transitions.js';
import { notificationEventSchema } from './alert-event-schema.js';

const groupRow = z.object({ id: z.number(), closesAt: z.number(), count: z.number() });
const maxMembers = 5000;

type Join = {
  channelId: number;
  rule: AlertRoutingRule;
  context: AlertRoutingEvent;
  event: NotificationEvent;
  decisionId: number;
  openingId: number | null;
  now: number;
};

function findOpeningGroup(db: DatabaseSync, input: Join) {
  if (input.openingId === null) return;
  const opening = z
    .object({
      event: z.string(),
      eventType: z.string(),
      severity: z.enum(['info', 'warning', 'critical']),
      monitorId: z.number().nullable(),
      groupId: z.number().nullable(),
    })
    .optional()
    .parse(
      syncDatabase(db)
        .select()
        .from(alertDecisions)
        .where(eq(alertDecisions.id, input.openingId))
        .get(),
    );
  if (!opening) return;
  const event = notificationEventSchema.parse(JSON.parse(opening.event) as unknown);
  const key = groupKey({
    ...input,
    event,
    context: {
      eventType: opening.eventType,
      severity: opening.severity,
      monitorId: opening.monitorId,
      groupId: opening.groupId,
    },
  });
  if (!key) return;
  return groupRow.optional().parse(
    syncDatabase(db)
      .select({ id: alertGroups.id, closesAt: alertGroups.closesAt, count: alertGroups.count })
      .from(alertGroups)
      .innerJoin(alertGroupMembers, eq(alertGroupMembers.groupId, alertGroups.id))
      .innerJoin(alertDeliveryJobs, eq(alertDeliveryJobs.groupId, alertGroups.id))
      .where(
        and(
          eq(alertGroupMembers.decisionId, input.openingId),
          eq(alertGroups.channelId, input.channelId),
          eq(alertGroups.ruleId, input.rule.id),
          eq(alertGroups.groupingKey, key),
          eq(alertGroups.state, 'open'),
          gt(alertGroups.closesAt, input.now),
          eq(alertDeliveryJobs.state, 'pending'),
          eq(alertDeliveryJobs.attempts, 0),
        ),
      )
      .limit(1)
      .get(),
  );
}

function groupKey(input: Join) {
  const { grouping } = input.rule;
  if (!grouping || (input.event.event !== 'down' && input.event.event !== 'reported')) return null;
  const scope = grouping.by === 'monitor' ? input.context.monitorId : input.context.groupId;
  if (scope === null) return null;
  return createHash('sha256')
    .update(
      JSON.stringify([
        grouping,
        scope,
        input.context.eventType,
        input.context.severity,
        input.rule.schedule ?? null,
      ]),
    )
    .digest('hex');
}

/** Must run in the event transaction; each group is isolated to one channel and policy snapshot. */
export function joinAlertGroup(db: DatabaseSync, input: Join) {
  const grouping = input.rule.grouping;
  if (!grouping) return null;
  let group = findOpeningGroup(db, input);
  const key = groupKey(input);
  if (!group && key)
    group = groupRow.optional().parse(
      syncDatabase(db)
        .select({ id: alertGroups.id, closesAt: alertGroups.closesAt, count: alertGroups.count })
        .from(alertGroups)
        .innerJoin(alertDeliveryJobs, eq(alertDeliveryJobs.groupId, alertGroups.id))
        .where(
          and(
            eq(alertGroups.channelId, input.channelId),
            eq(alertGroups.ruleId, input.rule.id),
            eq(alertGroups.groupingKey, key),
            eq(alertGroups.state, 'open'),
            gt(alertGroups.closesAt, input.now),
            eq(alertDeliveryJobs.state, 'pending'),
            eq(alertDeliveryJobs.attempts, 0),
          ),
        )
        .orderBy(desc(alertGroups.id))
        .limit(1)
        .get(),
    );
  if (group && group.count < maxMembers) {
    syncDatabase(db)
      .insert(alertGroupMembers)
      .values({ groupId: group.id, decisionId: input.decisionId, joinedAt: input.now })
      .run();
    syncDatabase(db)
      .update(alertGroups)
      .set({ lastAt: input.now, count: sql`${alertGroups.count} + 1` })
      .where(eq(alertGroups.id, group.id))
      .run();
    return { id: group.id, closesAt: group.closesAt, created: false };
  }
  if (!key) return null;
  const closesAt = input.now + grouping.windowMs;
  const id = Number(
    syncDatabase(db)
      .insert(alertGroups)
      .values({
        channelId: input.channelId,
        ruleId: input.rule.id,
        groupingKey: key,
        firstAt: input.now,
        lastAt: input.now,
        closesAt,
      })
      .run().lastInsertRowid,
  );
  syncDatabase(db)
    .insert(alertGroupMembers)
    .values({ groupId: id, decisionId: input.decisionId, joinedAt: input.now })
    .run();
  return { id, closesAt, created: true };
}

/** A group is withheld if any of its members is currently silenced. */
export function groupSilence(db: DatabaseSync, groupId: number, now: number) {
  const silences = createAlertControlsStore(db).activeSilences(now);
  if (silences.length === 0) return null;
  const rows = syncDatabase(db)
    .select({
      monitorId: alertDecisions.monitorId,
      groupId: alertDecisions.groupId,
      eventType: alertDecisions.eventType,
      severity: alertDecisions.severity,
    })
    .from(alertGroupMembers)
    .innerJoin(alertDecisions, eq(alertDecisions.id, alertGroupMembers.decisionId))
    .where(eq(alertGroupMembers.groupId, groupId))
    .all();
  const schema = z.object({
    monitorId: z.number().nullable(),
    groupId: z.number().nullable(),
    eventType: z.string(),
    severity: z.enum(['info', 'warning', 'critical']),
  });
  for (const raw of rows) {
    const event = schema.parse(raw);
    const silence = silences.find(({ selector }) => matchesAlertSelector(selector, event));
    if (silence) return silence;
  }
  return null;
}

export { scheduleAlertFollowUps } from './alert-follow-ups.js';
