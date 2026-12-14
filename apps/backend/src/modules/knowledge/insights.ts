import type { DatabaseSync } from 'node:sqlite';
import { and, count, desc, eq, gte, isNotNull, isNull, lt, lte, max, sql } from 'drizzle-orm';
import type { Insights } from '@homora/contracts';
import {
  knowledgeResolutions,
  knowledgeRunbookMonitors,
  knowledgeRunbookRevisions,
  knowledgeRunbooks,
  knowledgeRuns,
  monitors,
  serviceIncidents,
  syncDatabase,
} from '@homora/db';
import {
  failureClass,
  RUN_RESULTS,
  RUNBOOK_REVIEW_DAYS,
  type InsightWindow,
  type RunResult,
} from '@homora/shared';

const DAY = 86_400_000;
const TOP = 20;

const incidents = serviceIncidents;
const runs = knowledgeRuns;

type Window = { from: number; to: number; monitorId: number | undefined };

/** Incidents that recovered inside the window. */
const resolvedIn = ({ from, to, monitorId }: Window) =>
  and(
    isNotNull(incidents.endedAt),
    gte(incidents.endedAt, from),
    lte(incidents.endedAt, to),
    monitorId === undefined ? undefined : eq(incidents.serviceId, monitorId),
  );

function coverage(db: DatabaseSync, window: Window) {
  const rows = syncDatabase(db)
    .select({
      origin: incidents.origin,
      resolved: count(),
      documented: count(knowledgeResolutions.id),
    })
    .from(incidents)
    .leftJoin(knowledgeResolutions, eq(knowledgeResolutions.incidentId, incidents.id))
    .where(resolvedIn(window))
    .groupBy(incidents.origin)
    .all();
  const of = (origin: string) => {
    const row = rows.find((item) => item.origin === origin);
    return { resolved: row?.resolved ?? 0, documented: row?.documented ?? 0 };
  };
  return { automatic: of('automatic'), manual: of('manual') };
}

/** The same failure of the same monitor, at least twice in the window. */
function recurring(db: DatabaseSync, window: Window): Insights['recurring'] {
  const rows = syncDatabase(db)
    .select({
      monitorId: incidents.serviceId,
      monitorName: monitors.name,
      reason: incidents.reason,
      httpStatus: incidents.httpStatus,
      count: count(),
      documented: count(knowledgeResolutions.id),
      latestIncidentId: max(incidents.id),
    })
    .from(incidents)
    .innerJoin(monitors, eq(monitors.id, incidents.serviceId))
    .leftJoin(knowledgeResolutions, eq(knowledgeResolutions.incidentId, incidents.id))
    .where(and(resolvedIn(window), eq(incidents.origin, 'automatic')))
    .groupBy(incidents.serviceId, incidents.reason, incidents.httpStatus)
    .having(sql`count(*) >= 2`)
    .orderBy(desc(count()), desc(max(incidents.id)))
    .all();
  return (
    rows
      // A reading that says nothing about the failure is not a signature.
      .filter((row) => failureClass(row.reason, row.httpStatus) !== null)
      .slice(0, TOP)
      .map((row) => Object.assign(row, { latestIncidentId: row.latestIncidentId! }))
  );
}

const countsBy = (rows: { result: string | null; total: number }[]) =>
  Object.fromEntries(
    RUN_RESULTS.map((result) => [
      result,
      rows.filter((row) => row.result === result).reduce((sum, row) => sum + row.total, 0),
    ]),
  ) as Record<RunResult, number>;

/** Runs started in the window; with a monitor, the ones for its incidents. */
function runRows(db: DatabaseSync, { from, to, monitorId }: Window) {
  return syncDatabase(db)
    .select({ runbookId: runs.runbookId, result: runs.result, total: count() })
    .from(runs)
    .leftJoin(incidents, eq(incidents.id, runs.incidentId))
    .where(
      and(
        gte(runs.startedAt, from),
        lte(runs.startedAt, to),
        monitorId === undefined ? undefined : eq(incidents.serviceId, monitorId),
      ),
    )
    .groupBy(runs.runbookId, runs.result)
    .all();
}

const currentTitle = and(
  eq(knowledgeRunbookRevisions.runbookId, knowledgeRunbooks.id),
  eq(knowledgeRunbookRevisions.revision, knowledgeRunbooks.revision),
);

function usage(db: DatabaseSync, window: Window) {
  const rows = runRows(db, window);
  const totals = new Map<number, number>();
  for (const row of rows) totals.set(row.runbookId, (totals.get(row.runbookId) ?? 0) + row.total);
  const runbookUsage = [...totals]
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .slice(0, TOP)
    .map(([runbookId, total]) => ({
      runbookId,
      title:
        syncDatabase(db)
          .select({ title: knowledgeRunbookRevisions.title })
          .from(knowledgeRunbooks)
          .innerJoin(knowledgeRunbookRevisions, currentTitle)
          .where(eq(knowledgeRunbooks.id, runbookId))
          .get()?.title ?? '',
      runs: total,
      outcomes: countsBy(rows.filter((row) => row.runbookId === runbookId)),
    }));
  return {
    runs: {
      total: rows.reduce((sum, row) => sum + row.total, 0),
      active: rows.filter((row) => row.result === null).reduce((sum, row) => sum + row.total, 0),
      outcomes: countsBy(rows),
    },
    runbookUsage,
  };
}

/** Active runbooks whose text nobody has revised for half a year. */
function stale(db: DatabaseSync, { to, monitorId }: Window) {
  const store = syncDatabase(db);
  const bound =
    monitorId === undefined
      ? undefined
      : sql`${knowledgeRunbooks.id} IN ${store
          .select({ id: knowledgeRunbookMonitors.runbookId })
          .from(knowledgeRunbookMonitors)
          .where(eq(knowledgeRunbookMonitors.monitorId, monitorId))}`;
  return store
    .select({
      id: knowledgeRunbooks.id,
      title: knowledgeRunbookRevisions.title,
      revisedAt: knowledgeRunbookRevisions.createdAt,
    })
    .from(knowledgeRunbooks)
    .innerJoin(knowledgeRunbookRevisions, currentTitle)
    .where(
      and(
        isNull(knowledgeRunbooks.archivedAt),
        lt(knowledgeRunbookRevisions.createdAt, to - RUNBOOK_REVIEW_DAYS * DAY),
        bound,
      ),
    )
    .orderBy(knowledgeRunbookRevisions.createdAt, knowledgeRunbooks.id)
    .limit(TOP)
    .all();
}

/** Mean duration with and without a run started while the incident was open, each counted once. */
function duration(db: DatabaseSync, window: Window): Insights['duration'] {
  // Written out: Drizzle drops table names from a single-table selection, which would compare the
  // run's own id here.
  const followed = sql<number>`EXISTS (SELECT 1 FROM knowledge_runs r
    WHERE r.incident_id = service_incidents.id AND r.started_at >= service_incidents.started_at
      AND r.started_at <= service_incidents.ended_at)`;
  const rows = syncDatabase(db)
    .select({
      followed,
      total: count(),
      mean: sql<number>`avg(${incidents.endedAt} - ${incidents.startedAt})`,
    })
    .from(incidents)
    .where(and(resolvedIn(window), eq(incidents.origin, 'automatic')))
    .groupBy(followed)
    .all();
  const of = (value: number) => {
    const row = rows.find((item) => item.followed === value);
    return { count: row?.total ?? 0, meanMs: row ? Math.round(row.mean) : null };
  };
  return { withRun: of(1), withoutRun: of(0) };
}

/**
 * The figures of the last `days` × 24 hours up to `now`, for every monitor or one of them. The
 * window is made of instants, so it does not depend on the server's time zone.
 */
export function knowledgeSummary(
  db: DatabaseSync,
  { days, monitorId }: { days: InsightWindow; monitorId?: number },
  now = Date.now(),
): Insights {
  const window = { from: now - days * DAY, to: now, monitorId };
  return {
    days,
    from: window.from,
    to: window.to,
    ...coverage(db, window),
    recurring: recurring(db, window),
    ...usage(db, window),
    staleRunbooks: stale(db, window),
    duration: duration(db, window),
  };
}
