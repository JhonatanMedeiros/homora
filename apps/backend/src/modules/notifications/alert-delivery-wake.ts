import type { DatabaseSync } from 'node:sqlite';
import { and, eq, inArray, lt, min, notExists } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { alertDeliveryJobs, syncDatabase } from '@homora/db';

export function nextDeliveryWake(db: DatabaseSync): number | undefined {
  const database = syncDatabase(db);
  const active = alias(alertDeliveryJobs, 'active');
  const earlier = alias(alertDeliveryJobs, 'earlier');
  const lease = database
    .select({ at: min(alertDeliveryJobs.leaseUntil) })
    .from(alertDeliveryJobs)
    .where(inArray(alertDeliveryJobs.state, ['sending', 'testing']))
    .get()?.at;
  const due = database
    .select({ at: min(alertDeliveryJobs.dueAt) })
    .from(alertDeliveryJobs)
    .where(
      and(
        eq(alertDeliveryJobs.state, 'pending'),
        notExists(
          database
            .select({ id: active.id })
            .from(active)
            .where(
              and(eq(active.channelId, alertDeliveryJobs.channelId), eq(active.state, 'sending')),
            ),
        ),
        notExists(
          database
            .select({ id: earlier.id })
            .from(earlier)
            .where(
              and(
                eq(earlier.channelId, alertDeliveryJobs.channelId),
                eq(earlier.state, 'pending'),
                lt(earlier.id, alertDeliveryJobs.id),
              ),
            ),
        ),
      ),
    )
    .get()?.at;
  const times = [lease, due].filter(
    (value): value is number => value !== null && value !== undefined,
  );
  return times.length > 0 ? Math.min(...times) : undefined;
}
