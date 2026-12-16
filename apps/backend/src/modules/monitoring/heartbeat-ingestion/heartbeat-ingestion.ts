import { and, eq } from 'drizzle-orm';
import { heartbeatEvents, heartbeats, syncDatabase } from '@homora/db';
import { heartbeatTokenHash, heartbeatTokenMatches } from '../heartbeat-config/index.js';
import { HeartbeatConflict } from '../heartbeat-scheduling/index.js';
import { advanceHeartbeat } from '../heartbeat-scheduling/index.js';
import { pruneHeartbeatHistory } from './heartbeat-retention.js';
import { heartbeatEventOrderOf, rememberHeartbeatEventOrder } from './heartbeat-order.js';
import { applyHeartbeatIngestionEvent } from './heartbeat-ingestion-state.js';
import type { HeartbeatIngestionInput } from './heartbeat-ingestion-types.js';

export class HeartbeatIdempotencyConflict extends Error {}
export type HeartbeatResult = 'accepted' | 'duplicate' | 'unauthorized' | 'disabled' | 'backlog';
type Orm = ReturnType<typeof syncDatabase>;
function fingerprint(event: HeartbeatIngestionInput['event']): string {
  return heartbeatTokenHash(
    JSON.stringify([
      event.type,
      event.runId ?? null,
      event.message ?? null,
      event.occurredAt ?? null,
    ]),
  );
}

/** Runs inside the caller's transaction; it records no external deliveries. */
export function ingestHeartbeat(input: HeartbeatIngestionInput, token: string): HeartbeatResult {
  const { db, id, event, now, transitions } = input;
  const orm = syncDatabase(db);
  const config = orm.select().from(heartbeats).where(eq(heartbeats.monitorId, id)).get();
  if (!heartbeatTokenMatches(config?.tokenHash, token) || !config) return 'unauthorized';
  const prior = orm
    .select()
    .from(heartbeatEvents)
    .where(and(eq(heartbeatEvents.monitorId, id), eq(heartbeatEvents.eventId, event.eventId)))
    .get();
  if (prior) {
    if (prior.fingerprint !== fingerprint(event)) throw new HeartbeatIdempotencyConflict();
    return 'duplicate';
  }
  if (!config.enabled) return 'disabled';
  const tick = advanceHeartbeat(db, id, now);
  if (!tick.suspended) transitions.push(...tick.transitions);
  if (!tick.caughtUp) return 'backlog';
  const current = orm.select().from(heartbeats).where(eq(heartbeats.monitorId, id)).get()!;
  const order = heartbeatEventOrderOf(db, id, event, now, current.activatedAt);
  let occurrenceId: number | null = null;
  if (!tick.suspended && !order.stale) {
    occurrenceId = applyHeartbeatIngestionEvent(input, order.occurredAt);
    rememberHeartbeatEventOrder(db, id, order);
  } else if ((event.type === 'start' && !event.runId) || (event.type === 'signal' && event.runId)) {
    throw new HeartbeatConflict();
  }
  storeEvent(orm, input, order, tick.suspended, occurrenceId);
  pruneHeartbeatHistory(db, id, now);
  return 'accepted';
}

function storeEvent(
  orm: Orm,
  { id, event, now }: HeartbeatIngestionInput,
  order: ReturnType<typeof heartbeatEventOrderOf>,
  suspended: boolean,
  occurrenceId: number | null,
) {
  orm
    .insert(heartbeatEvents)
    .values({
      monitorId: id,
      eventId: event.eventId,
      fingerprint: fingerprint(event),
      type: event.type,
      runId: event.runId ?? null,
      message: event.message ?? null,
      receivedAt: now,
      occurredAt: order.occurredAt,
      stale: order.stale,
      duringMaintenance: suspended,
      occurrenceId,
    })
    .run();
}
