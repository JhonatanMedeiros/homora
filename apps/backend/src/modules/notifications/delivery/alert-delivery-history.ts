import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { desc, eq, lt } from 'drizzle-orm';
import {
  alertDeliveryJobs,
  alertDeliveryAttempts,
  notificationChannels,
  syncDatabase,
} from '@homora/db';
import { alertDeliveryAttempt, alertDeliveryEntry } from '@homora/contracts';
import { notificationEventSchema } from './alert-delivery-store.js';

const rowSchema = z.object({
  id: z.number(),
  channelId: z.number(),
  decisionId: z.number().nullable(),
  groupId: z.number().nullable(),
  followUpId: z.number().nullable(),
  channelName: z.string().nullable(),
  kind: z.enum(['event', 'test', 'retry']),
  event: z.string(),
  state: z.enum(['pending', 'sending', 'testing', 'accepted', 'failed', 'cancelled', 'uncertain']),
  attempts: z.number(),
  createdAt: z.number(),
  finishedAt: z.number().nullable(),
  lastError: z.string().nullable(),
});
const attemptRow = z.object({
  id: z.number(),
  attemptedAt: z.number(),
  result: z.enum(['sending', 'accepted', 'failed', 'cancelled', 'uncertain']),
  error: z.string().nullable(),
});

/** Never return an error stored by a transport or an older version without a whitelist. */
function safeError(value: string | null): string | null {
  if (value === null) return null;
  return /^(?:HTTP [1-5]\d\d|Delivery failed|Delivery outcome unknown|Delivery expired|Incident closed or acknowledged|Discarded after restore|Opening not delivered|Recovered before notification window|State changed before notification window|Silenced before delivery|Channel unavailable)$/u.test(
    value,
  )
    ? value
    : 'Delivery failed';
}

export function createAlertDeliveryHistory(db: DatabaseSync) {
  return {
    list(limit: number, before?: number) {
      const rows = syncDatabase(db)
        .select({
          id: alertDeliveryJobs.id,
          channelId: alertDeliveryJobs.channelId,
          decisionId: alertDeliveryJobs.decisionId,
          groupId: alertDeliveryJobs.groupId,
          followUpId: alertDeliveryJobs.followUpId,
          channelName: notificationChannels.name,
          kind: alertDeliveryJobs.kind,
          event: alertDeliveryJobs.event,
          state: alertDeliveryJobs.state,
          attempts: alertDeliveryJobs.attempts,
          createdAt: alertDeliveryJobs.createdAt,
          finishedAt: alertDeliveryJobs.finishedAt,
          lastError: alertDeliveryJobs.lastError,
        })
        .from(alertDeliveryJobs)
        .leftJoin(notificationChannels, eq(notificationChannels.id, alertDeliveryJobs.channelId))
        .where(before === undefined ? undefined : lt(alertDeliveryJobs.id, before))
        .orderBy(desc(alertDeliveryJobs.id))
        .limit(limit + 1)
        .all();
      const items = rows.slice(0, limit).map((raw) => {
        const row = rowSchema.parse(raw);
        const event = notificationEventSchema.parse(JSON.parse(row.event) as unknown);
        return alertDeliveryEntry.parse({
          id: row.id,
          channelId: row.channelId,
          decisionId: row.decisionId,
          groupId: row.groupId,
          followUpId: row.followUpId,
          channelName: row.channelName,
          kind: row.kind,
          eventType: event.event,
          serviceName: event.service.name,
          state: row.state,
          attempts: row.attempts,
          createdAt: row.createdAt,
          finishedAt: row.finishedAt,
          lastError: safeError(row.lastError),
        });
      });
      return { items, nextBefore: rows.length > limit ? items.at(-1)!.id : null };
    },
    attempts(jobId: number) {
      if (
        !syncDatabase(db)
          .select({ id: alertDeliveryJobs.id })
          .from(alertDeliveryJobs)
          .where(eq(alertDeliveryJobs.id, jobId))
          .get()
      )
        return null;
      return syncDatabase(db)
        .select({
          id: alertDeliveryAttempts.id,
          attemptedAt: alertDeliveryAttempts.attemptedAt,
          result: alertDeliveryAttempts.result,
          error: alertDeliveryAttempts.error,
        })
        .from(alertDeliveryAttempts)
        .where(eq(alertDeliveryAttempts.jobId, jobId))
        .orderBy(desc(alertDeliveryAttempts.id))
        .limit(100)
        .all()
        .map((raw) => {
          const row = attemptRow.parse(raw);
          return alertDeliveryAttempt.parse({ ...row, error: safeError(row.error) });
        });
    },
  };
}
