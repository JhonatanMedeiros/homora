import type { DatabaseSync } from 'node:sqlite';
import { and, eq, isNull, or, sql } from 'drizzle-orm';
import { heartbeatConditions, heartbeatOccurrences, heartbeatRuns, syncDatabase } from '@homora/db';
import { z } from 'zod';
import type { HeartbeatState } from '../heartbeat-scheduling/index.js';

const runOutcome = z.enum(['success', 'failure']).nullable();
const conditionKind = z.enum(['missed', 'runtime', 'failure']);

/** Load the current generation and all live causes; never infer health from historical events. */
export function readHeartbeatState(
  db: DatabaseSync,
  monitorId: number,
  generation: number,
  runId?: string,
): HeartbeatState {
  const windows = readWindows(db, monitorId, generation);
  const runs = readRuns(db, monitorId, runId);
  const conditions = readConditions(db, monitorId);
  return { windows, runs, conditions };
}

function readWindows(db: DatabaseSync, monitorId: number, generation: number) {
  const orm = syncDatabase(db);
  return orm
    .select()
    .from(heartbeatOccurrences)
    .where(
      and(
        eq(heartbeatOccurrences.monitorId, monitorId),
        eq(heartbeatOccurrences.generation, generation),
        isNull(heartbeatOccurrences.satisfiedAt),
        isNull(heartbeatOccurrences.expiredAt),
      ),
    )
    .all()
    .map((row) => ({
      id: row.id,
      scheduledAt: row.scheduledAt,
      acceptsFrom: row.acceptsFrom,
      deadline: row.deadline,
      satisfied: row.satisfiedAt !== null,
      expired: row.expiredAt !== null,
    }));
}

function readRuns(db: DatabaseSync, monitorId: number, runId?: string) {
  const orm = syncDatabase(db);
  return orm
    .select()
    .from(heartbeatRuns)
    .where(
      and(
        eq(heartbeatRuns.monitorId, monitorId),
        or(
          isNull(heartbeatRuns.finishedAt),
          eq(heartbeatRuns.outcome, 'failure'),
          runId === undefined ? undefined : eq(heartbeatRuns.runId, runId),
        ),
      ),
    )
    .all()
    .map((row) => ({
      id: row.runId,
      startedAt: row.startedAt,
      deadline: row.deadline,
      finishedAt: row.finishedAt,
      outcome: runOutcome.parse(row.outcome),
    }));
}

function readConditions(db: DatabaseSync, monitorId: number) {
  const orm = syncDatabase(db);
  return orm
    .select()
    .from(heartbeatConditions)
    .where(and(eq(heartbeatConditions.monitorId, monitorId), isNull(heartbeatConditions.clearedAt)))
    .all()
    .map((row) => ({
      kind: conditionKind.parse(row.kind),
      key: row.key,
      startedAt: row.startedAt,
      occurrenceAt: row.occurrenceAt,
      effectiveAt: row.effectiveAt,
    }));
}

/** Persist only transitions, preserving cleared rows and preventing old results from rewriting them. */
export function writeHeartbeatState(
  db: DatabaseSync,
  monitorId: number,
  before: HeartbeatState,
  after: HeartbeatState,
  at: number,
) {
  const orm = syncDatabase(db);
  writeWindows(orm, before, after, at);
  writeRuns(orm, monitorId, before, after);
  writeConditions(orm, monitorId, before, after, at);
}

type Orm = ReturnType<typeof syncDatabase>;
function writeWindows(orm: Orm, before: HeartbeatState, after: HeartbeatState, at: number) {
  const previous = new Map(before.windows.map((item) => [item.id, item]));
  for (const window of after.windows) {
    const old = previous.get(window.id);
    if (!old) throw new Error('Unknown heartbeat occurrence');
    if (old.satisfied !== window.satisfied || old.expired !== window.expired)
      orm
        .update(heartbeatOccurrences)
        .set({
          satisfiedAt: window.satisfied ? at : null,
          expiredAt: window.expired ? window.deadline : null,
        })
        .where(eq(heartbeatOccurrences.id, window.id))
        .run();
  }
}
function writeRuns(orm: Orm, monitorId: number, before: HeartbeatState, after: HeartbeatState) {
  const previous = new Map(before.runs.map((item) => [item.id, item]));
  for (const run of after.runs) {
    const old = previous.get(run.id);
    if (!old)
      orm
        .insert(heartbeatRuns)
        .values({
          monitorId,
          runId: run.id,
          startedAt: run.startedAt,
          deadline: run.deadline,
          finishedAt: run.finishedAt,
          outcome: run.outcome,
        })
        .run();
    else if (old.finishedAt !== run.finishedAt || old.outcome !== run.outcome)
      orm
        .update(heartbeatRuns)
        .set({ finishedAt: run.finishedAt, outcome: run.outcome })
        .where(and(eq(heartbeatRuns.monitorId, monitorId), eq(heartbeatRuns.runId, run.id)))
        .run();
  }
}
const keyOf = (condition: HeartbeatState['conditions'][number]) =>
  `${condition.kind}:${condition.key}`;
function writeConditions(
  orm: Orm,
  monitorId: number,
  before: HeartbeatState,
  after: HeartbeatState,
  at: number,
) {
  clearRemovedConditions(orm, monitorId, before, after, at);
  const old = new Map(before.conditions.map((condition) => [keyOf(condition), condition]));
  for (const condition of after.conditions) {
    const previous = old.get(keyOf(condition));
    if (
      !previous ||
      previous.startedAt !== condition.startedAt ||
      previous.occurrenceAt !== condition.occurrenceAt ||
      previous.effectiveAt !== condition.effectiveAt
    )
      orm
        .insert(heartbeatConditions)
        .values({ monitorId, ...condition, clearedAt: null })
        .onConflictDoUpdate({
          target: [
            heartbeatConditions.monitorId,
            heartbeatConditions.kind,
            heartbeatConditions.key,
          ],
          set: {
            startedAt: condition.startedAt,
            occurrenceAt: condition.occurrenceAt,
            effectiveAt: condition.effectiveAt,
            clearedAt: null,
          },
        })
        .run();
  }
}

function clearRemovedConditions(
  orm: Orm,
  monitorId: number,
  before: HeartbeatState,
  after: HeartbeatState,
  at: number,
) {
  const current = new Set(after.conditions.map((condition) => keyOf(condition)));
  for (const condition of before.conditions) {
    if (!current.has(keyOf(condition)))
      orm
        .update(heartbeatConditions)
        .set({ clearedAt: at })
        .where(
          and(
            eq(heartbeatConditions.monitorId, monitorId),
            eq(heartbeatConditions.kind, condition.kind),
            eq(heartbeatConditions.key, condition.key),
            isNull(heartbeatConditions.clearedAt),
          ),
        )
        .run();
  }
}

/** Paused time must not consume any unfinished execution's runtime budget. */
export function shiftHeartbeatRuns(db: DatabaseSync, monitorId: number, duration: number) {
  if (duration <= 0) return;
  syncDatabase(db)
    .update(heartbeatRuns)
    .set({ deadline: sql`${heartbeatRuns.deadline} + ${duration}` })
    .where(and(eq(heartbeatRuns.monitorId, monitorId), isNull(heartbeatRuns.finishedAt)))
    .run();
}
