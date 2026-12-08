import type { DatabaseSync } from 'node:sqlite';
import { and, desc, eq, isNotNull, lt, or, sql } from 'drizzle-orm';
import {
  heartbeatConditions,
  heartbeatEventOrder,
  heartbeatEvents,
  heartbeatOccurrences,
  heartbeatRuns,
  syncDatabase,
} from '@homora/db';

const RETAIN_MS = 30 * 24 * 60 * 60_000;
const MAX_EVENTS = 10_000;

/** Prunes only history; active causes, open runs and incidents are never removed. */
export function pruneHeartbeatHistory(
  db: DatabaseSync,
  monitorId: number,
  now: number,
  maxEvents = MAX_EVENTS,
) {
  const orm = syncDatabase(db);
  const cutoff = now - RETAIN_MS;
  orm
    .delete(heartbeatEvents)
    .where(and(eq(heartbeatEvents.monitorId, monitorId), lt(heartbeatEvents.receivedAt, cutoff)))
    .run();
  const oldest = orm
    .select({ id: heartbeatEvents.id })
    .from(heartbeatEvents)
    .where(eq(heartbeatEvents.monitorId, monitorId))
    .orderBy(desc(heartbeatEvents.id))
    .limit(1)
    .offset(maxEvents - 1)
    .get();
  if (oldest)
    orm
      .delete(heartbeatEvents)
      .where(and(eq(heartbeatEvents.monitorId, monitorId), lt(heartbeatEvents.id, oldest.id)))
      .run();
  pruneCompletedRunsAndOccurrences(db, monitorId, cutoff);
  pruneOrderAndConditions(db, monitorId, cutoff);
}

function pruneCompletedRunsAndOccurrences(db: DatabaseSync, monitorId: number, cutoff: number) {
  const orm = syncDatabase(db);
  orm
    .delete(heartbeatOccurrences)
    .where(
      and(
        eq(heartbeatOccurrences.monitorId, monitorId),
        lt(heartbeatOccurrences.deadline, cutoff),
        or(
          isNotNull(heartbeatOccurrences.expiredAt),
          isNotNull(heartbeatOccurrences.satisfiedAt),
          sql`${heartbeatOccurrences.generation} <> (SELECT generation FROM heartbeats WHERE monitor_id=${heartbeatOccurrences.monitorId})`,
        ),
      ),
    )
    .run();
  orm
    .delete(heartbeatRuns)
    .where(
      and(
        eq(heartbeatRuns.monitorId, monitorId),
        isNotNull(heartbeatRuns.finishedAt),
        lt(heartbeatRuns.finishedAt, cutoff),
        sql`NOT EXISTS (SELECT 1 FROM heartbeat_conditions c WHERE c.monitor_id = ${heartbeatRuns.monitorId}
      AND c.cleared_at IS NULL AND ((c.kind = 'failure' AND c.key = 'run:' || ${heartbeatRuns.runId})
      OR (c.kind = 'runtime' AND c.key = ${heartbeatRuns.runId})))`,
      ),
    )
    .run();
}

function pruneOrderAndConditions(db: DatabaseSync, monitorId: number, cutoff: number) {
  const orm = syncDatabase(db);
  orm
    .delete(heartbeatEventOrder)
    .where(
      and(
        eq(heartbeatEventOrder.monitorId, monitorId),
        sql`${heartbeatEventOrder.scope} <> 'standalone'`,
        sql`NOT EXISTS (SELECT 1 FROM heartbeat_runs r WHERE r.monitor_id = ${heartbeatEventOrder.monitorId}
      AND 'run:' || r.run_id = ${heartbeatEventOrder.scope})`,
      ),
    )
    .run();
  orm
    .delete(heartbeatConditions)
    .where(
      and(
        eq(heartbeatConditions.monitorId, monitorId),
        isNotNull(heartbeatConditions.clearedAt),
        lt(heartbeatConditions.clearedAt, cutoff),
      ),
    )
    .run();
}
