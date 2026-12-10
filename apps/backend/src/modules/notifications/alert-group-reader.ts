import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { and, desc, eq, lt } from 'drizzle-orm';
import {
  alertGroups,
  alertGroupMembers,
  alertDecisions,
  notificationChannels,
  syncDatabase,
} from '@homora/db';
import { notificationEventSchema } from './alert-event-schema.js';

const groupRow = z.object({
  id: z.number(),
  channelId: z.number(),
  channelName: z.string().nullable(),
  state: z.enum(['open', 'closed']),
  firstAt: z.number(),
  lastAt: z.number(),
  closesAt: z.number(),
  count: z.number(),
});
const memberRow = z.object({ decisionId: z.number(), event: z.string(), eventType: z.string() });
export function createAlertGroupReader(db: DatabaseSync) {
  return {
    list(limit: number, before?: number) {
      const raw = syncDatabase(db)
        .select({
          id: alertGroups.id,
          channelId: alertGroups.channelId,
          channelName: notificationChannels.name,
          state: alertGroups.state,
          firstAt: alertGroups.firstAt,
          lastAt: alertGroups.lastAt,
          closesAt: alertGroups.closesAt,
          count: alertGroups.count,
        })
        .from(alertGroups)
        .leftJoin(notificationChannels, eq(notificationChannels.id, alertGroups.channelId))
        .where(before === undefined ? undefined : lt(alertGroups.id, before))
        .orderBy(desc(alertGroups.id))
        .limit(limit + 1)
        .all();
      const items = raw.slice(0, limit).map((row) => groupRow.parse(row));
      return { items, nextBefore: raw.length > limit ? items.at(-1)!.id : null };
    },
    members(id: number, limit: number, before?: number) {
      if (
        !syncDatabase(db)
          .select({ id: alertGroups.id })
          .from(alertGroups)
          .where(eq(alertGroups.id, id))
          .get()
      )
        return null;
      const raw = syncDatabase(db)
        .select({
          decisionId: alertDecisions.id,
          event: alertDecisions.event,
          eventType: alertDecisions.eventType,
        })
        .from(alertGroupMembers)
        .innerJoin(alertDecisions, eq(alertDecisions.id, alertGroupMembers.decisionId))
        .where(
          and(
            eq(alertGroupMembers.groupId, id),
            before === undefined ? undefined : lt(alertDecisions.id, before),
          ),
        )
        .orderBy(desc(alertDecisions.id))
        .limit(limit + 1)
        .all();
      const items = raw.slice(0, limit).map((value) => {
        const row = memberRow.parse(value);
        const event = notificationEventSchema.parse(JSON.parse(row.event) as unknown);
        return {
          decisionId: row.decisionId,
          eventType: row.eventType,
          serviceName: event.service.name,
          at: event.at,
        };
      });
      return { items, nextBefore: raw.length > limit ? items.at(-1)!.decisionId : null };
    },
  };
}
