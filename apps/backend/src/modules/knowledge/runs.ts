import type { DatabaseSync } from 'node:sqlite';
import { and, asc, count, desc, eq, lt, max, or, sql } from 'drizzle-orm';
import type { Run, RunQuery, RunSummary } from '@homora/contracts';
import {
  knowledgeRunbookRevisions,
  knowledgeRunbooks,
  knowledgeRuns,
  knowledgeRunSteps,
  syncDatabase,
} from '@homora/db';
import { RUN_RESULTS, runbookReferences, type RunResult } from '@homora/shared';
import { readIncidentFacts } from '../monitoring/index.js';
import { authorOf } from './authors.js';
import { KnowledgeError } from './errors.js';
import { contentOf, runbookRefs } from './runbooks.js';

const PAGE = 20;
const runs = knowledgeRuns;
const steps = knowledgeRunSteps;
const revisions = knowledgeRunbookRevisions;

/** Each run with the revision of its runbook that it follows. */
const withRevision = (db: DatabaseSync) =>
  syncDatabase(db)
    .select({ run: runs, revision: revisions, currentRevision: knowledgeRunbooks.revision })
    .from(runs)
    .innerJoin(
      revisions,
      and(eq(revisions.runbookId, runs.runbookId), eq(revisions.revision, runs.revision)),
    )
    .innerJoin(knowledgeRunbooks, eq(knowledgeRunbooks.id, runs.runbookId));

type Row = ReturnType<ReturnType<typeof withRevision>['all']>[number];

const progressOf = (db: DatabaseSync, runId: number) =>
  syncDatabase(db)
    .select({ stepId: steps.stepId, done: steps.done, note: steps.note })
    .from(steps)
    .where(eq(steps.runId, runId))
    .orderBy(asc(steps.stepId))
    .all();

function summaryOf(db: DatabaseSync, { run, revision }: Row): RunSummary {
  return {
    id: run.id,
    runbookId: run.runbookId,
    title: revision.title,
    revision: run.revision,
    incidentId: run.incidentId,
    startedBy: authorOf(db, run.startedBy),
    startedAt: run.startedAt,
    endedAt: run.endedAt,
    result: run.result as RunResult | null,
    stepCount: contentOf(revision).steps.length,
    doneCount: progressOf(db, run.id).filter((step) => step.done).length,
  };
}

export function runRow(db: DatabaseSync, id: number): Row {
  const row = withRevision(db).where(eq(runs.id, id)).get();
  if (!row) throw new KnowledgeError('knowledge-not-found');
  return row;
}

export function getRun(db: DatabaseSync, id: number): Run {
  const row = runRow(db, id);
  const content = contentOf(row.revision);
  return {
    ...summaryOf(db, row),
    version: row.run.version,
    notes: row.run.notes,
    content,
    references: runbookRefs(db, runbookReferences(content)),
    progress: progressOf(db, id),
    incident: row.run.incidentId === null ? null : readIncidentFacts(db, row.run.incidentId),
    currentRevision: row.currentRevision,
  };
}

function afterCursor(cursor: string) {
  const [startedAt, id] = cursor.split('_').map(Number) as [number, number];
  return or(lt(runs.startedAt, startedAt), and(eq(runs.startedAt, startedAt), lt(runs.id, id)));
}

export function listRuns(db: DatabaseSync, query: RunQuery, limit = PAGE) {
  const rows = withRevision(db)
    .where(
      and(
        query.runbookId === undefined ? undefined : eq(runs.runbookId, Number(query.runbookId)),
        query.incidentId === undefined ? undefined : eq(runs.incidentId, Number(query.incidentId)),
        query.cursor ? afterCursor(query.cursor) : undefined,
      ),
    )
    .orderBy(desc(runs.startedAt), desc(runs.id))
    .limit(limit + 1)
    .all();
  const page = rows.slice(0, limit);
  const last = page.at(-1)?.run;
  return {
    runs: page.map((row) => summaryOf(db, row)),
    nextCursor: rows.length > limit && last ? `${last.startedAt}_${last.id}` : null,
  };
}

/** How often a runbook was run, when last, and how those runs ended. */
export function runStats(db: DatabaseSync, runbookId: number) {
  const rows = syncDatabase(db)
    .select({ result: runs.result, total: count(), last: max(runs.startedAt) })
    .from(runs)
    .where(eq(runs.runbookId, runbookId))
    .groupBy(sql`${runs.result}`)
    .all();
  const outcomes = Object.fromEntries(
    RUN_RESULTS.map((result) => [result, rows.find((row) => row.result === result)?.total ?? 0]),
  ) as Record<RunResult, number>;
  return {
    runCount: rows.reduce((total, row) => total + row.total, 0),
    lastRunAt: rows.length > 0 ? Math.max(...rows.map((row) => row.last ?? 0)) : null,
    outcomes,
  };
}
