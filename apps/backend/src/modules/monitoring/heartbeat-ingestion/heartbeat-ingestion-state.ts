import { eq } from 'drizzle-orm';
import { heartbeats, syncDatabase } from '@homora/db';
import { applyHeartbeatEvent, heartbeatOccurrenceForEvent } from '../heartbeat-scheduling/index.js';
import { readHeartbeatState, writeHeartbeatState } from './heartbeat-persistence.js';
import { reconcileHeartbeatIncident } from './heartbeat-incidents.js';
import type { HeartbeatIngestionInput } from './heartbeat-ingestion-types.js';

export function applyHeartbeatIngestionEvent(
  { db, id, event, now, transitions }: HeartbeatIngestionInput,
  occurredAt: number,
) {
  const config = syncDatabase(db)
    .select()
    .from(heartbeats)
    .where(eq(heartbeats.monitorId, id))
    .get()!;
  const state = readHeartbeatState(db, id, config.generation, event.runId);
  const occurrence =
    event.type === 'start' ? undefined : heartbeatOccurrenceForEvent(state, now, occurredAt);
  const next = applyHeartbeatEvent(state, event, now, config.maxRuntimeMs, occurredAt);
  writeHeartbeatState(db, id, state, next, now);
  const transition = reconcileHeartbeatIncident(db, id, next.conditions, now);
  if (transition) transitions.push(transition);
  return occurrence?.id ?? null;
}
