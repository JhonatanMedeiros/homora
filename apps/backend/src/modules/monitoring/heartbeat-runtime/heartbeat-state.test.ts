import { expect, it } from 'vitest';
import {
  applyHeartbeatEvent,
  expireHeartbeat,
  HeartbeatConflict,
  type HeartbeatState,
} from './heartbeat-state.js';

const initial = (): HeartbeatState => ({
  windows: [
    { id: 1, scheduledAt: 100, acceptsFrom: 0, deadline: 110, satisfied: false, expired: false },
    { id: 2, scheduledAt: 200, acceptsFrom: 150, deadline: 210, satisfied: false, expired: false },
  ],
  runs: [],
  conditions: [],
});

it('opens the first missed deadline and only a later eligible success clears it', () => {
  const waiting = expireHeartbeat(initial(), 110);
  expect(waiting.conditions).toEqual([]);
  const late = expireHeartbeat(waiting, 111);
  expect(late.conditions).toEqual([
    { kind: 'missed', key: 'schedule', startedAt: 110, occurrenceAt: 100, effectiveAt: 110 },
  ]);
  expect(applyHeartbeatEvent(late, { type: 'signal' }, 120, null).conditions).toHaveLength(1);
  expect(applyHeartbeatEvent(late, { type: 'signal' }, 200, null).conditions).toEqual([]);
});

it('does not let an older completion satisfy a newer window or clear a later deadline', () => {
  const failed = expireHeartbeat(initial(), 151);
  const old = applyHeartbeatEvent(failed, { type: 'signal' }, 200, null, 105);
  expect(old.conditions).toEqual(failed.conditions);
  expect(old.windows[1].satisfied).toBe(false);
  const current = applyHeartbeatEvent(old, { type: 'signal' }, 201, null, 200);
  expect(current.conditions).toEqual([]);
  expect(current.windows[1].satisfied).toBe(true);
});

it('does not let a start or another run success clear an active failure', () => {
  let state = applyHeartbeatEvent(initial(), { type: 'start', runId: 'a' }, 1, 1000);
  state = applyHeartbeatEvent(state, { type: 'failure', runId: 'a' }, 100, 1000);
  state = applyHeartbeatEvent(state, { type: 'start', runId: 'b' }, 101, 1000);
  state = applyHeartbeatEvent(state, { type: 'success', runId: 'b' }, 102, 1000);
  expect(state.conditions).toEqual([
    { kind: 'failure', key: 'run:a', startedAt: 100, occurrenceAt: 100, effectiveAt: 100 },
  ]);
  state = applyHeartbeatEvent(state, { type: 'success', runId: 'a' }, 103, 1000);
  expect(state.conditions).toEqual([]);
});

it('does not mark a timely reported failure as a missed signal', () => {
  const failed = applyHeartbeatEvent(initial(), { type: 'failure' }, 100, null);
  const expired = expireHeartbeat(failed, 111);
  expect(expired.conditions).toEqual([
    { kind: 'failure', key: 'standalone', startedAt: 100, occurrenceAt: 100, effectiveAt: 100 },
  ]);
});

it('tracks concurrent timeouts separately and a late completion clears only its own', () => {
  let state = applyHeartbeatEvent(initial(), { type: 'start', runId: 'a' }, 1, 10);
  state = applyHeartbeatEvent(state, { type: 'start', runId: 'b' }, 2, 10);
  state = expireHeartbeat(state, 13);
  expect(state.conditions.map(({ key }) => key)).toEqual(['a', 'b']);
  state = applyHeartbeatEvent(state, { type: 'success', runId: 'a' }, 14, 10);
  expect(state.conditions.map(({ key }) => key)).toEqual(['b']);
  expect(() => applyHeartbeatEvent(state, { type: 'failure', runId: 'a' }, 15, 10)).toThrow(
    HeartbeatConflict,
  );
});

it('rejects missing starts and repeated distinct completions without changing the input', () => {
  const state = initial();
  expect(() => applyHeartbeatEvent(state, { type: 'success', runId: 'missing' }, 100, 10)).toThrow(
    HeartbeatConflict,
  );
  expect(() => applyHeartbeatEvent(state, { type: 'start' }, 100, 10)).toThrow(HeartbeatConflict);
  expect(state).toEqual(initial());
});

it('clears a standalone failure after a later successful signal even outside a schedule window', () => {
  const failing = applyHeartbeatEvent(
    { windows: [], runs: [], conditions: [] },
    { type: 'failure' },
    100,
    null,
  );
  const recovered = applyHeartbeatEvent(failing, { type: 'signal' }, 200, null);
  expect(recovered.conditions).toEqual([]);
});
