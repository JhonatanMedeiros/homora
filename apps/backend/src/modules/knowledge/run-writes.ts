import type { DatabaseSync } from 'node:sqlite';
import { and, eq, isNull } from 'drizzle-orm';
import type { Run } from '@homora/contracts';
import { knowledgeRuns, knowledgeRunSteps, syncDatabase } from '@homora/db';
import type { RunResult } from '@homora/shared';
import { readIncidentFacts } from '../monitoring/index.js';
import { atomically } from './database.js';
import { KnowledgeError } from './errors.js';
import { refuseCredentials } from './input.js';
import { contentOf, currentRunbook } from './runbooks.js';
import { getRun, runRow } from './runs.js';

const runs = knowledgeRuns;
const steps = knowledgeRunSteps;

export type RunStart = { runbookId: number; incidentId?: number; startKey: string };

/** The run a repeated or competing start should join, if there is one. */
function existingRun(db: DatabaseSync, { runbookId, incidentId, startKey }: RunStart) {
  const store = syncDatabase(db);
  const columns = { id: runs.id, runbookId: runs.runbookId };
  const repeated = store.select(columns).from(runs).where(eq(runs.startKey, startKey)).get();
  if (repeated) {
    if (repeated.runbookId !== runbookId) throw new KnowledgeError('knowledge-conflict');
    return repeated.id;
  }
  if (incidentId === undefined) return null;
  return store
    .select(columns)
    .from(runs)
    .where(
      and(eq(runs.runbookId, runbookId), eq(runs.incidentId, incidentId), isNull(runs.endedAt)),
    )
    .get()?.id;
}

/** Pins the runbook's current revision; later edits leave the run as it was. */
export function startRun(db: DatabaseSync, start: RunStart, actor: string, now = Date.now()): Run {
  return atomically(db, () => {
    const existing = existingRun(db, start);
    if (existing) return getRun(db, existing);
    const { book } = currentRunbook(db, start.runbookId);
    if (book.archivedAt !== null) throw new KnowledgeError('runbook-archived');
    if (start.incidentId !== undefined && !readIncidentFacts(db, start.incidentId))
      throw new KnowledgeError('incident-not-found');
    const { lastInsertRowid } = syncDatabase(db)
      .insert(runs)
      .values({
        runbookId: book.id,
        revision: book.revision,
        incidentId: start.incidentId ?? null,
        startKey: start.startKey,
        startedBy: actor,
        startedAt: now,
        updatedAt: now,
      })
      .run();
    return getRun(db, Number(lastInsertRowid));
  });
}

/** Applies one change to an active run that nobody else changed since `version`. */
function change(
  db: DatabaseSync,
  { id, version, now }: { id: number; version: number; now: number },
  apply: (run: ReturnType<typeof runRow>) => Partial<typeof runs.$inferInsert>,
): Run {
  return atomically(db, () => {
    const row = runRow(db, id);
    if (row.run.endedAt !== null) throw new KnowledgeError('run-finished');
    if (row.run.version !== version) throw new KnowledgeError('knowledge-conflict');
    const values = apply(row);
    syncDatabase(db)
      .update(runs)
      .set({ ...values, version: version + 1, updatedAt: now })
      .where(eq(runs.id, id))
      .run();
    return getRun(db, id);
  });
}

export type StepChange = {
  id: number;
  stepId: string;
  done: boolean;
  note: string;
  version: number;
};

export function setStep(db: DatabaseSync, input: StepChange, now = Date.now()): Run {
  const { id, stepId, done, note, version } = input;
  refuseCredentials(note);
  return change(db, { id, version, now }, (row) => {
    if (!contentOf(row.revision).steps.some((step) => step.id === stepId))
      throw new KnowledgeError('invalid-data');
    syncDatabase(db)
      .insert(steps)
      .values({ runId: id, stepId, done, note, updatedAt: now })
      .onConflictDoUpdate({
        target: [steps.runId, steps.stepId],
        set: { done, note, updatedAt: now },
      })
      .run();
    return {};
  });
}

export function setNotes(
  db: DatabaseSync,
  id: number,
  { notes, version }: { notes: string; version: number },
  now = Date.now(),
): Run {
  refuseCredentials(notes);
  return change(db, { id, version, now }, () => ({ notes }));
}

/** Records how it went. The incident stays as it is. */
export function finishRun(
  db: DatabaseSync,
  id: number,
  { result, version }: { result: RunResult; version: number },
  now = Date.now(),
): Run {
  return change(db, { id, version, now }, () => ({ result, endedAt: now }));
}

export function removeRun(db: DatabaseSync, id: number) {
  atomically(db, () => {
    if (runRow(db, id).run.endedAt === null) throw new KnowledgeError('run-active');
    syncDatabase(db).delete(runs).where(eq(runs.id, id)).run();
  });
}
