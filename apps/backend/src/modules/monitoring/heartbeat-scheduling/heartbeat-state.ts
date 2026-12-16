import { heartbeatDeadlinePassed, selectHeartbeatOccurrence } from './heartbeat-schedule.js';
import { HeartbeatCapacity } from '../heartbeat-ingestion/index.js';
export { HeartbeatCapacity } from '../heartbeat-ingestion/index.js';

export type HeartbeatRun = {
  id: string;
  startedAt: number;
  deadline: number;
  finishedAt: number | null;
  outcome: 'success' | 'failure' | null;
};
export type HeartbeatWindow = {
  id: number;
  scheduledAt: number;
  acceptsFrom: number;
  deadline: number;
  satisfied: boolean;
  expired: boolean;
};
export type HeartbeatCondition = {
  kind: 'missed' | 'runtime' | 'failure';
  key: string;
  startedAt: number;
  occurrenceAt: number | null;
  effectiveAt: number;
};
export type HeartbeatState = {
  windows: HeartbeatWindow[];
  runs: HeartbeatRun[];
  conditions: HeartbeatCondition[];
};
export type HeartbeatEvent = {
  type: 'start' | 'success' | 'failure' | 'signal';
  runId?: string;
};

export class HeartbeatConflict extends Error {
  constructor() {
    super('heartbeat-event-conflict');
  }
}

/** Advance deadlines independently: a later successful occurrence cannot hide a running timeout. */
export function expireHeartbeat(state: HeartbeatState, now: number): HeartbeatState {
  const conditions = [...state.conditions];
  let missedIndex = conditions.findIndex((condition) => condition.kind === 'missed');
  const windows = state.windows.map((window) => {
    if (window.satisfied || window.expired || !heartbeatDeadlinePassed(window.deadline, now))
      return window;
    if (missedIndex < 0)
      conditions.push({
        kind: 'missed',
        key: 'schedule',
        startedAt: window.deadline,
        occurrenceAt: window.scheduledAt,
        effectiveAt: window.deadline,
      });
    else {
      const existing = conditions[missedIndex];
      conditions[missedIndex] = {
        ...existing,
        startedAt: Math.min(existing.startedAt, window.deadline),
        occurrenceAt: Math.max(existing.occurrenceAt ?? window.scheduledAt, window.scheduledAt),
        effectiveAt: Math.max(existing.effectiveAt, window.deadline),
      };
    }
    if (missedIndex < 0) missedIndex = conditions.length - 1;
    return { ...window, expired: true };
  });
  for (const run of state.runs) {
    if (
      run.finishedAt === null &&
      heartbeatDeadlinePassed(run.deadline, now) &&
      !conditions.some((condition) => condition.kind === 'runtime' && condition.key === run.id)
    )
      conditions.push({
        kind: 'runtime',
        key: run.id,
        startedAt: run.deadline,
        occurrenceAt: null,
        effectiveAt: run.deadline,
      });
  }
  return { ...state, windows, conditions };
}

/** A causally older completion cannot satisfy a window after a newer condition exists. */
export function heartbeatOccurrenceForEvent(
  state: HeartbeatState,
  receivedAt: number,
  occurredAt: number,
) {
  if (state.conditions.some((condition) => condition.effectiveAt > occurredAt)) return;
  return selectHeartbeatOccurrence(
    state.windows.filter((window) => !window.expired && occurredAt >= window.acceptsFrom),
    receivedAt,
  );
}

/**
 * Apply one new event after advancing deadlines. Idempotent retries are resolved before calling
 * this function. A failed run may later report success as an explicit correction for that run.
 */
export function applyHeartbeatEvent(
  previous: HeartbeatState,
  event: HeartbeatEvent,
  receivedAt: number,
  maxRuntimeMs: number | null,
  occurredAt: number = receivedAt,
): HeartbeatState {
  const state = expireHeartbeat(previous, receivedAt);
  const run =
    event.runId === undefined ? undefined : state.runs.find((item) => item.id === event.runId);
  if (event.type === 'start') {
    if (!event.runId || run || maxRuntimeMs === null) throw new HeartbeatConflict();
    if (state.runs.filter((item) => item.outcome !== 'success').length >= 1000)
      throw new HeartbeatCapacity();
    return {
      ...state,
      runs: [
        ...state.runs,
        {
          id: event.runId,
          startedAt: receivedAt,
          deadline: receivedAt + maxRuntimeMs,
          finishedAt: null,
          outcome: null,
        },
      ],
    };
  }
  if (event.type === 'signal' && event.runId !== undefined) throw new HeartbeatConflict();
  if (
    event.runId &&
    (!run || run.outcome === 'success' || (run.outcome === 'failure' && event.type !== 'success'))
  )
    throw new HeartbeatConflict();

  return finishHeartbeatEvent(state, event, run, receivedAt, occurredAt);
}

function finishHeartbeatEvent(
  state: HeartbeatState,
  event: HeartbeatEvent,
  run: HeartbeatRun | undefined,
  receivedAt: number,
  occurredAt: number,
): HeartbeatState {
  const occurrence = heartbeatOccurrenceForEvent(state, receivedAt, occurredAt);
  const success = event.type === 'success' || event.type === 'signal';
  const windows = occurrence
    ? state.windows.map((window) =>
        window.id === occurrence.id ? { ...window, satisfied: true } : window,
      )
    : state.windows;
  const conditions = updateHeartbeatConditions(
    state.conditions,
    occurrence,
    run,
    success,
    receivedAt,
    occurredAt,
  );
  const runs = run
    ? state.runs.map((item) =>
        item.id === run.id
          ? {
              ...item,
              finishedAt: receivedAt,
              outcome: success ? ('success' as const) : ('failure' as const),
            }
          : item,
      )
    : state.runs;
  return { windows, runs, conditions };
}

function updateHeartbeatConditions(
  conditions: HeartbeatCondition[],
  occurrence: HeartbeatWindow | undefined,
  run: HeartbeatRun | undefined,
  success: boolean,
  receivedAt: number,
  occurredAt: number,
): HeartbeatCondition[] {
  if (success) return clearHeartbeatConditions(conditions, occurrence, run, occurredAt);
  const key = run ? `run:${run.id}` : 'standalone';
  const existing = conditions.find(
    (condition) => condition.kind === 'failure' && condition.key === key,
  );
  if (existing)
    return conditions.map((condition) =>
      condition === existing
        ? { ...condition, effectiveAt: Math.max(condition.effectiveAt, occurredAt) }
        : condition,
    );
  return [
    ...conditions,
    {
      kind: 'failure',
      key,
      startedAt: receivedAt,
      occurrenceAt: occurrence?.scheduledAt ?? null,
      effectiveAt: occurredAt,
    },
  ];
}

function clearHeartbeatConditions(
  conditions: HeartbeatCondition[],
  occurrence: HeartbeatWindow | undefined,
  run: HeartbeatRun | undefined,
  occurredAt: number,
): HeartbeatCondition[] {
  return conditions.filter((condition) => {
    if (occurredAt < condition.effectiveAt) return true;
    if (
      occurrence &&
      condition.kind === 'missed' &&
      condition.occurrenceAt !== null &&
      condition.occurrenceAt < occurrence.scheduledAt
    )
      return false;
    if (
      run &&
      ((condition.kind === 'runtime' && condition.key === run.id) ||
        (condition.kind === 'failure' && condition.key === `run:${run.id}`))
    )
      return false;
    return !(!run && condition.kind === 'failure' && condition.key === 'standalone');
  });
}
