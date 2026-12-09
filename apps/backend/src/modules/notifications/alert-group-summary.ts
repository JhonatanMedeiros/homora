import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { alertGroups, alertGroupMembers, alertDecisions, syncDatabase } from '@homora/db';
import { notificationEventSchema } from './alert-event-schema.js';

export type AlertGroupSummary = {
  id: number;
  count: number;
  events: {
    event: 'down' | 'up' | 'reported' | 'reported-resolved';
    serviceName: string;
    at: string;
  }[];
};

/** A bounded summary; the full membership remains available through the alert center. */
export function readAlertGroupSummary(db: DatabaseSync, groupId: number): AlertGroupSummary {
  const group = z
    .object({ count: z.number().int().positive() })
    .parse(
      syncDatabase(db)
        .select({ count: alertGroups.count })
        .from(alertGroups)
        .where(eq(alertGroups.id, groupId))
        .get(),
    );
  const events = syncDatabase(db)
    .select({ event: alertDecisions.event })
    .from(alertGroupMembers)
    .innerJoin(alertDecisions, eq(alertDecisions.id, alertGroupMembers.decisionId))
    .where(eq(alertGroupMembers.groupId, groupId))
    .orderBy(alertGroupMembers.joinedAt, alertGroupMembers.decisionId)
    .limit(20)
    .all()
    .map((row) => {
      const raw = z.object({ event: z.string() }).parse(row);
      const event = notificationEventSchema.parse(JSON.parse(raw.event) as unknown);
      return { event: event.event, serviceName: event.service.name, at: event.at };
    });
  return { id: groupId, count: group.count, events };
}

export { groupSilence } from './alert-groups.js';
