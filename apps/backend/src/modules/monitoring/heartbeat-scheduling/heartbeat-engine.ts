import type { DatabaseSync } from 'node:sqlite';
import type { HeartbeatEventInput } from '@homora/contracts';
import type { IncidentTransition } from '../incidents/index.js';
import { advanceHeartbeat } from './heartbeat-tick.js';
import { heartbeatTransaction } from '../heartbeat-config/index.js';
import { pruneHeartbeatHistory } from '../heartbeat-ingestion/index.js';
import { ingestHeartbeat, type HeartbeatResult } from '../heartbeat-ingestion/index.js';

export { heartbeatTokenHash, heartbeatTokenMatches } from '../heartbeat-config/index.js';
export { HeartbeatIdempotencyConflict } from '../heartbeat-ingestion/index.js';
export type { HeartbeatResult } from '../heartbeat-ingestion/index.js';
type TransitionHandler = (transition: IncidentTransition) => void;

/** A transition callback writes inbox data inside the transaction; delivery runs after commit. */
export function createHeartbeatEngine(
  db: DatabaseSync,
  record: TransitionHandler,
  announce: TransitionHandler,
  clock: () => number = Date.now,
) {
  const emit = (transitions: IncidentTransition[]) => {
    for (const transition of transitions) record(transition);
  };
  return {
    receive(id: number, token: string, event: HeartbeatEventInput): HeartbeatResult {
      const transitions: IncidentTransition[] = [];
      const result = heartbeatTransaction(db, () => {
        const received = ingestHeartbeat({ db, id, event, now: clock(), transitions }, token);
        emit(transitions);
        return received;
      });
      for (const transition of transitions) announce(transition);
      return result;
    },
    tick(id: number) {
      const transitions: IncidentTransition[] = [];
      const result = heartbeatTransaction(db, () => {
        const now = clock();
        const tick = advanceHeartbeat(db, id, now);
        pruneHeartbeatHistory(db, id, now);
        if (!tick.suspended) transitions.push(...tick.transitions);
        emit(transitions);
        return tick;
      });
      for (const transition of transitions) announce(transition);
      return result;
    },
  };
}
