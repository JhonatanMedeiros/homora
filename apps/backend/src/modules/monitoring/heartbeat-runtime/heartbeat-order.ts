import type { DatabaseSync } from 'node:sqlite';
import { and, eq } from 'drizzle-orm';
import { heartbeatEventOrder, syncDatabase } from '@homora/db';
import type { HeartbeatEventInput } from '@homora/contracts';

const MAX_CLOCK_AHEAD = 5 * 60_000;
const MAX_EVENT_AGE = 30 * 24 * 60 * 60_000;
const rank = { start: 0, failure: 1, signal: 2, success: 2 } as const;
export class HeartbeatTimestampInvalid extends Error {}

/** Deadlines use receipt time; client time only prevents older events from replacing newer facts. */
export function heartbeatEventOrderOf(
  db: DatabaseSync,
  id: number,
  event: HeartbeatEventInput,
  now: number,
  floor: number,
) {
  const occurredAt = event.occurredAt ?? now;
  if (occurredAt > now + MAX_CLOCK_AHEAD) throw new HeartbeatTimestampInvalid();
  const scope = event.runId ? `run:${event.runId}` : 'standalone';
  const current = syncDatabase(db)
    .select()
    .from(heartbeatEventOrder)
    .where(and(eq(heartbeatEventOrder.monitorId, id), eq(heartbeatEventOrder.scope, scope)))
    .get();
  const stale =
    occurredAt < floor ||
    occurredAt < now - MAX_EVENT_AGE ||
    (current !== undefined &&
      (occurredAt < current.occurredAt ||
        (event.occurredAt !== undefined &&
          occurredAt === current.occurredAt &&
          rank[event.type] <= current.rank)));
  return { occurredAt, scope, rank: rank[event.type], stale };
}

export function rememberHeartbeatEventOrder(
  db: DatabaseSync,
  id: number,
  order: ReturnType<typeof heartbeatEventOrderOf>,
) {
  syncDatabase(db)
    .insert(heartbeatEventOrder)
    .values({ monitorId: id, scope: order.scope, occurredAt: order.occurredAt, rank: order.rank })
    .onConflictDoUpdate({
      target: [heartbeatEventOrder.monitorId, heartbeatEventOrder.scope],
      set: { occurredAt: order.occurredAt, rank: order.rank },
    })
    .run();
}
