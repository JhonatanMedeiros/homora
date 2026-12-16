import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { and, asc, eq, isNotNull, isNull } from 'drizzle-orm';
import {
  heartbeatConditions,
  heartbeatEpisodes,
  heartbeatOccurrences,
  heartbeatRuns,
  heartbeats,
  monitors,
  syncDatabase,
} from '@homora/db';
import { heartbeatScheduleSchema, type Heartbeat } from '@homora/contracts';

type Config = typeof heartbeats.$inferSelect;

export function heartbeatDetails(db: DatabaseSync, row: Config): Heartbeat {
  const orm = syncDatabase(db);
  const monitor = orm.select().from(monitors).where(eq(monitors.id, row.monitorId)).get();
  if (!monitor) throw new Error('Heartbeat monitor missing');
  const conditions = readConditions(db, row);
  const runs = readRuns(db, row);
  const episode = readEpisode(db, row);
  const completed = readCompleted(db, row);
  const pending = readPending(db, row);
  const status =
    row.enabled === false
      ? 'disabled'
      : row.maintenanceSince === null
        ? conditions.length > 0
          ? 'failing'
          : completed
            ? 'healthy'
            : 'waiting'
        : 'maintenance';
  return {
    id: row.monitorId,
    name: monitor.name,
    serviceId: row.serviceId,
    isPublic: monitor.isPublic,
    requiresToken: row.tokenHash === '',
    schedule: heartbeatScheduleSchema.parse(JSON.parse(row.schedule)),
    toleranceMs: row.toleranceMs,
    maxRuntimeMs: row.maxRuntimeMs,
    enabled: row.enabled,
    nextAt: pending?.scheduledAt ?? row.nextAt,
    nextDeadline: pending?.deadline ?? row.nextAt + row.toleranceMs,
    status,
    conditions: conditions.slice(0, 20).map((condition) => ({
      kind: z.enum(['missed', 'runtime', 'failure']).parse(condition.kind),
      startedAt: condition.startedAt,
      runId:
        condition.kind === 'runtime'
          ? condition.key
          : condition.kind === 'failure' && condition.key.startsWith('run:')
            ? condition.key.slice(4)
            : null,
    })),
    conditionsTruncated: conditions.length > 20,
    runs: runs.slice(0, 20),
    runsTruncated: runs.length > 20,
    manuallyResolved: episode !== undefined && episode.manuallyResolvedAt !== null,
    occurrences: readOccurrenceCounts(db, row),
  };
}

function readConditions(db: DatabaseSync, row: Config) {
  const orm = syncDatabase(db);
  return orm
    .select({
      kind: heartbeatConditions.kind,
      startedAt: heartbeatConditions.startedAt,
      key: heartbeatConditions.key,
    })
    .from(heartbeatConditions)
    .where(
      and(eq(heartbeatConditions.monitorId, row.monitorId), isNull(heartbeatConditions.clearedAt)),
    )
    .orderBy(asc(heartbeatConditions.startedAt), asc(heartbeatConditions.id))
    .limit(21)
    .all();
}

function readRuns(db: DatabaseSync, row: Config) {
  const orm = syncDatabase(db);
  return orm
    .select({
      id: heartbeatRuns.runId,
      startedAt: heartbeatRuns.startedAt,
      deadline: heartbeatRuns.deadline,
    })
    .from(heartbeatRuns)
    .where(and(eq(heartbeatRuns.monitorId, row.monitorId), isNull(heartbeatRuns.finishedAt)))
    .orderBy(asc(heartbeatRuns.startedAt), asc(heartbeatRuns.runId))
    .limit(21)
    .all();
}

function readEpisode(db: DatabaseSync, row: Config) {
  const orm = syncDatabase(db);
  return orm
    .select()
    .from(heartbeatEpisodes)
    .where(and(eq(heartbeatEpisodes.monitorId, row.monitorId), isNull(heartbeatEpisodes.endedAt)))
    .get();
}

function readCompleted(db: DatabaseSync, row: Config) {
  const orm = syncDatabase(db);
  return orm
    .select({ id: heartbeatOccurrences.id })
    .from(heartbeatOccurrences)
    .where(
      and(
        eq(heartbeatOccurrences.monitorId, row.monitorId),
        eq(heartbeatOccurrences.generation, row.generation),
        isNotNull(heartbeatOccurrences.satisfiedAt),
      ),
    )
    .get();
}

function readPending(db: DatabaseSync, row: Config) {
  const orm = syncDatabase(db);
  return orm
    .select({
      scheduledAt: heartbeatOccurrences.scheduledAt,
      deadline: heartbeatOccurrences.deadline,
    })
    .from(heartbeatOccurrences)
    .where(
      and(
        eq(heartbeatOccurrences.monitorId, row.monitorId),
        eq(heartbeatOccurrences.generation, row.generation),
        isNull(heartbeatOccurrences.satisfiedAt),
        isNull(heartbeatOccurrences.expiredAt),
      ),
    )
    .orderBy(asc(heartbeatOccurrences.scheduledAt))
    .get();
}

/** Counts retained opportunities without treating unreported old generations as missed. */
function readOccurrenceCounts(db: DatabaseSync, row: Config) {
  return z.object({ reported: z.number(), missed: z.number(), pending: z.number() }).parse(
    db
      .prepare(`SELECT
      COUNT(*) FILTER (WHERE satisfied_at IS NOT NULL) AS reported,
      COUNT(*) FILTER (WHERE expired_at IS NOT NULL) AS missed,
      COUNT(*) FILTER (WHERE generation=? AND satisfied_at IS NULL AND expired_at IS NULL) AS pending
      FROM heartbeat_occurrences WHERE monitor_id=?`)
      .get(row.generation, row.monitorId),
  );
}
