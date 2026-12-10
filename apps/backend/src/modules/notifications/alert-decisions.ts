import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { desc, lt } from 'drizzle-orm';
import { alertDecisions, syncDatabase } from '@homora/db';
import { alertDecisionSchema } from '@homora/contracts';
import { notificationEventSchema } from './alert-delivery-store.js';

const rowSchema = z.object({
  id: z.number(),
  event: z.string(),
  eventType: z.string(),
  severity: z.enum(['info', 'warning', 'critical']),
  monitorId: z.number().nullable(),
  groupId: z.number().nullable(),
  ruleId: z.number().nullable(),
  silenceId: z.number().nullable(),
  openingDecisionId: z.number().nullable(),
  outcome: z.enum(['routed', 'discarded', 'suppressed', 'no-channels']),
  createdAt: z.number(),
});
export function createAlertDecisionReader(db: DatabaseSync) {
  return (limit: number, before?: number) => {
    const rows = syncDatabase(db)
      .select()
      .from(alertDecisions)
      .where(before === undefined ? undefined : lt(alertDecisions.id, before))
      .orderBy(desc(alertDecisions.id))
      .limit(limit + 1)
      .all();
    const items = rows.slice(0, limit).map((value) => {
      const { event, ...row } = rowSchema.parse(value);
      const decoded = notificationEventSchema.parse(JSON.parse(event) as unknown);
      return alertDecisionSchema.parse({ ...row, serviceName: decoded.service.name });
    });
    return { items, nextBefore: rows.length > limit ? items.at(-1)!.id : null };
  };
}

export { createAlertFollowUpReader } from './alert-follow-up-reader.js';
