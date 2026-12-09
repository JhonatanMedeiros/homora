import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it, vi } from 'vitest';
import type { Service } from '@homora/shared';
import type { ServiceStatus } from './monitor.js';
import { createMeasurementGuard, type MeasurementTransition } from './measurement.js';

const MIN = 60_000;
const t0 = Date.parse('2026-11-14T06:00:00.000Z');

const services = (count: number) =>
  Array.from(
    { length: count },
    (_, index) => ({ id: index + 1, name: `S${index + 1}` }) as Service,
  );

function status(kind: 'ok' | ServiceStatus['reason'], minute: number): ServiceStatus {
  const ok = kind === 'ok';
  return {
    status: ok ? 'available' : 'unavailable',
    lastAttempt: new Date(t0 + minute * MIN).toISOString(),
    reason: ok ? 'reachable' : kind,
    httpStatus: null,
    latencyMs: null,
  };
}
/** One cycle: every service measured at `minute`, with the given outcome per service. */
const cycle = (outcomes: ('ok' | ServiceStatus['reason'])[], minute: number) =>
  Object.fromEntries(outcomes.map((kind, index) => [index + 1, status(kind, minute)]));

function setup() {
  const db = new DatabaseSync(':memory:');
  db.exec(
    `CREATE TABLE measurement_incidents(id INTEGER PRIMARY KEY AUTOINCREMENT,started_at INTEGER NOT NULL,ended_at INTEGER,reason TEXT NOT NULL,failing INTEGER NOT NULL,measured INTEGER NOT NULL,monitors TEXT NOT NULL DEFAULT '[]',source_id TEXT);`,
  );
  const transitions: MeasurementTransition[] = [];
  const guard = createMeasurementGuard(db, (transition) => transitions.push(transition));
  return { db, guard, transitions };
}
const feed = (
  guard: ReturnType<typeof setup>['guard'],
  outcomes: ('ok' | ServiceStatus['reason'])[],
  minute: number,
) => {
  const states = cycle(outcomes, minute);
  guard.observe(services(outcomes.length), states, t0 + minute * MIN);
  return guard.mask(states);
};

describe('measurement guard', () => {
  it('rolls back the incident and downstream writes when recording a transition fails, then retries the same cycle', () => {
    const { db } = setup();
    db.exec('CREATE TABLE recorded_transitions(kind TEXT NOT NULL)');
    const fail = vi.fn<() => void>().mockImplementationOnce(() => {
      throw new Error('queue unavailable');
    });
    const guard = createMeasurementGuard(db, ({ kind }) => {
      db.prepare('INSERT INTO recorded_transitions VALUES(?)').run(kind);
      fail();
    });
    const bad = Array.from({ length: 5 }, () => 'no-response' as const);
    feed(guard, bad, 0);
    expect(() => feed(guard, bad, 1)).toThrow('queue unavailable');
    expect(guard.current()).toBeNull();
    expect(db.prepare('SELECT COUNT(*) AS n FROM measurement_incidents').get()).toEqual({ n: 0 });
    expect(db.prepare('SELECT COUNT(*) AS n FROM recorded_transitions').get()).toEqual({ n: 0 });
    feed(guard, bad, 1);
    expect(guard.current()).not.toBeNull();
    expect(db.prepare('SELECT kind FROM recorded_transitions').all()).toEqual([{ kind: 'down' }]);
  });

  it('holds back the first widespread cycle and declares one global incident on the second', () => {
    const { guard, transitions, db } = setup();
    const all = Array.from({ length: 8 }, () => 'destination-blocked' as const);
    const first = feed(guard, all, 0);
    expect(guard.current()).toBeNull();
    expect(Object.values(first).every((state) => state.status === 'unknown')).toBe(true);
    const second = feed(guard, all, 1);
    expect(Object.values(second).every((state) => state.status === 'unknown')).toBe(true);
    expect(guard.current()).toMatchObject({
      reason: 'destination-blocked',
      failing: 8,
      measured: 8,
      endedAt: null,
    });
    expect(transitions.map(({ kind }) => kind)).toEqual(['down']);
    expect(guard.current()?.monitors).toHaveLength(8);
    expect(db.prepare('SELECT COUNT(*) AS n FROM measurement_incidents').get()).toEqual({ n: 1 });
  });

  it('keeps a service with a different reason visible, so it still opens its own incident', () => {
    const { guard } = setup();
    const outcomes = [
      ...Array.from({ length: 7 }, () => 'no-response' as const),
      'error-status' as const,
      'ok' as const,
      'ok' as const,
    ];
    // 7 of 10 is below 80%: nothing is held, nothing is declared.
    feed(guard, outcomes, 0);
    feed(guard, outcomes, 1);
    expect(guard.current()).toBeNull();

    const widespread = [
      ...Array.from({ length: 8 }, () => 'no-response' as const),
      'error-status' as const,
      'ok' as const,
    ];
    feed(guard, widespread, 2);
    const masked = feed(guard, widespread, 3);
    expect(guard.current()).not.toBeNull();
    expect(masked[1].status).toBe('unknown');
    expect(masked[9].status).toBe('unavailable');
    expect(masked[10].status).toBe('available');
  });

  it('does nothing below four monitors', () => {
    const { guard } = setup();
    const outcomes = Array.from({ length: 3 }, () => 'no-response' as const);
    feed(guard, outcomes, 0);
    const second = feed(guard, outcomes, 1);
    expect(guard.current()).toBeNull();
    expect(second[1].status).toBe('unavailable');
  });

  it('releases a single widespread cycle that does not repeat', () => {
    const { guard, transitions } = setup();
    feed(
      guard,
      Array.from({ length: 5 }, () => 'no-response' as const),
      0,
    );
    const next = feed(
      guard,
      Array.from({ length: 5 }, () => 'ok' as const),
      1,
    );
    expect(guard.current()).toBeNull();
    expect(transitions).toEqual([]);
    expect(Object.values(next).every((state) => state.status === 'available')).toBe(true);
  });

  it('does not count the same checks twice', () => {
    const { guard } = setup();
    const states = cycle(
      Array.from({ length: 5 }, () => 'no-response' as const),
      0,
    );
    guard.observe(services(5), states, t0);
    guard.observe(services(5), states, t0 + 1);
    expect(guard.current()).toBeNull();
  });

  it('closes on recovery and never lets checks made while blind count afterwards', () => {
    const { guard, transitions } = setup();
    const bad = Array.from({ length: 5 }, () => 'no-response' as const);
    feed(guard, bad, 0);
    feed(guard, bad, 1);
    // Four monitors recover; the fifth keeps its stale failure from minute 1.
    const states = {
      ...cycle(
        Array.from({ length: 5 }, () => 'ok' as const),
        2,
      ),
      5: status('no-response', 1),
    };
    guard.observe(services(5), states, t0 + 2 * MIN);
    expect(guard.current()).toBeNull();
    expect(transitions.map(({ kind }) => kind)).toEqual(['down', 'up']);
    expect(transitions[1].incident.endedAt).toBe(t0 + 2 * MIN);
    const masked = guard.mask(states);
    expect(masked[5].status).toBe('unknown');
    expect(masked[1].status).toBe('available');
  });

  it('resumes the open incident after a restart', () => {
    const { db, guard } = setup();
    const bad = Array.from({ length: 5 }, () => 'no-response' as const);
    feed(guard, bad, 0);
    feed(guard, bad, 1);
    const reloaded = createMeasurementGuard(db);
    expect(reloaded.current()?.id).toBe(guard.current()?.id);
    feed(
      reloaded,
      Array.from({ length: 5 }, () => 'ok' as const),
      2,
    );
    expect(reloaded.current()).toBeNull();
  });
});

describe('states shown to people', () => {
  it('passes states through until a measurement failure is confirmed', () => {
    const { guard } = setup();
    const states = cycle(
      Array.from({ length: 8 }, () => 'destination-blocked' as const),
      0,
    );
    guard.observe(services(8), states, t0);
    expect(guard.present(states)).toBe(states);
  });

  it('shows the monitors that share the reason as unmeasured, and no others', () => {
    const { guard } = setup();
    const outcomes = [
      ...Array.from({ length: 8 }, () => 'destination-blocked' as const),
      'no-response',
      'ok',
    ] as const;
    feed(guard, [...outcomes], 0);
    feed(guard, [...outcomes], 1);
    const shown = guard.present(cycle([...outcomes], 2));
    expect(shown[1]).toMatchObject({ status: 'unknown', unmeasured: true });
    expect(shown[9]).toMatchObject({ status: 'unavailable' });
    expect(shown[9]?.unmeasured).toBeUndefined();
    expect(shown[10]).toMatchObject({ status: 'available' });
  });
});
