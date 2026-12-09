import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { desc, eq, lt } from 'drizzle-orm';
import { alertFollowUps, alertDecisions, notificationChannels, syncDatabase } from '@homora/db';
import { alertFollowUpSchema } from '@homora/contracts';
import { notificationEventSchema } from './alert-event-schema.js';

const rowSchema = z.object({
  id: z.number(),
  decisionId: z.number(),
  incidentId: z.number().nullable(),
  channelId: z.number(),
  channelName: z.string().nullable(),
  step: z.number(),
  occurrence: z.number(),
  kind: z.enum(['reminder', 'escalation']),
  deadlineAt: z.number(),
  nextAttemptAt: z.number(),
  state: z.enum(['pending', 'queued', 'cancelled', 'skipped', 'delivered', 'failed', 'uncertain']),
  reason: z.string().nullable(),
  event: z.string(),
});

export function createAlertFollowUpReader(db: DatabaseSync) {
  return (limit: number, before?: number) => {
    const rows = syncDatabase(db)
      .select({
        id: alertFollowUps.id,
        decisionId: alertFollowUps.decisionId,
        incidentId: alertFollowUps.incidentId,
        channelId: alertFollowUps.channelId,
        channelName: notificationChannels.name,
        step: alertFollowUps.step,
        occurrence: alertFollowUps.occurrence,
        kind: alertFollowUps.kind,
        deadlineAt: alertFollowUps.deadlineAt,
        nextAttemptAt: alertFollowUps.nextAttemptAt,
        state: alertFollowUps.state,
        reason: alertFollowUps.reason,
        event: alertDecisions.event,
      })
      .from(alertFollowUps)
      .innerJoin(alertDecisions, eq(alertDecisions.id, alertFollowUps.decisionId))
      .leftJoin(notificationChannels, eq(notificationChannels.id, alertFollowUps.channelId))
      .where(before === undefined ? undefined : lt(alertFollowUps.id, before))
      .orderBy(desc(alertFollowUps.id))
      .limit(limit + 1)
      .all();
    const items = rows.slice(0, limit).map((raw) => {
      const { event, reason, ...row } = rowSchema.parse(raw);
      const parsed = notificationEventSchema.parse(JSON.parse(event) as unknown);
      const safe =
        reason === 'Incident closed or acknowledged' ||
        reason === 'Discarded after restore' ||
        reason === 'Channel unavailable' ||
        reason === 'Superseded by a later step' ||
        reason === 'Delivery failed' ||
        reason === 'Delivery expired' ||
        reason === 'Delivery outcome unknown' ||
        reason === 'Awaiting incident' ||
        reason === 'Silenced' ||
        reason === 'Outside notification window' ||
        /^HTTP [1-5]\d\d$/u.test(reason ?? '')
          ? reason
          : null;
      return alertFollowUpSchema.parse({ ...row, reason: safe, serviceName: parsed.service.name });
    });
    return { items, nextBefore: rows.length > limit ? items.at(-1)!.id : null };
  };
}
