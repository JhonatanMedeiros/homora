import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { createCapacityStore } from './store.js';

const policy = {
  attention: 80,
  critical: 90,
  attentionRecovery: 75,
  criticalRecovery: 85,
  enterMs: 120_000,
  recoverMs: 120_000,
  intervalMs: 60_000,
};
const series = {
  id: 's1',
  sourceKind: 'test',
  sourceId: 'source',
  resourceKey: 'root',
  resourceName: 'Root',
  metric: 'disk' as const,
  unit: 'bytes' as const,
  generation: 1,
  intervalMs: 60_000,
  createdAt: 0,
};
const database = createDatabase(':memory:');
const sqlite = getSqliteHandle(database.db);
afterAll(() => database.close());
afterEach(() => {
  sqlite.exec(
    'DELETE FROM inbox_notifications; DELETE FROM capacity_deliveries; DELETE FROM capacity_transitions; DELETE FROM capacity_incidents; DELETE FROM capacity_rules; DELETE FROM capacity_samples; DELETE FROM capacity_series;',
  );
});

describe('capacity storage', () => {
  it('persists one incident and each transition atomically, ignoring duplicate readings', () => {
    const store = createCapacityStore(sqlite);
    store.register(series);
    store.configure('s1', policy, 0);
    for (const observedAt of [0, 60_000, 120_000])
      store.observe('s1', { observedAt, receivedAt: observedAt, used: 95, total: 100 });
    expect(
      store.observe('s1', { observedAt: 120_000, receivedAt: 120_000, used: 0, total: 100 }),
    ).toBe(false);
    expect(
      sqlite.prepare('SELECT severity, started_at, ended_at FROM capacity_incidents').all(),
    ).toEqual([{ severity: 'critical', started_at: 120_000, ended_at: null }]);
    expect(sqlite.prepare('SELECT severity FROM capacity_transitions').all()).toEqual([
      { severity: 'critical' },
    ]);
    for (const observedAt of [180_000, 240_000, 300_000])
      store.observe('s1', { observedAt, receivedAt: observedAt, used: 60, total: 100 });
    expect(sqlite.prepare('SELECT ended_at, disposition FROM capacity_incidents').get()).toEqual({
      ended_at: 300_000,
      disposition: 'recovered',
    });
    expect(
      sqlite.prepare('SELECT severity FROM capacity_transitions ORDER BY observed_at').all(),
    ).toEqual([{ severity: 'critical' }, { severity: 'normal' }]);
    expect(store.history('s1', 0, 300_000)).toHaveLength(6);
  });
  it('closes an old rule generation without claiming recovery and rejects malformed samples', () => {
    const store = createCapacityStore(sqlite);
    store.register(series);
    store.configure('s1', policy, 0);
    for (const observedAt of [0, 60_000, 120_000])
      store.observe('s1', { observedAt, receivedAt: observedAt, used: 95, total: 100 });
    expect(store.configure('s1', policy, 130_000)).toBe(2);
    expect(sqlite.prepare('SELECT ended_at, disposition FROM capacity_incidents').get()).toEqual({
      ended_at: 130_000,
      disposition: 'rule-changed',
    });
    expect(sqlite.prepare('SELECT COUNT(*) AS n FROM capacity_transitions').get()).toEqual({
      n: 1,
    });
    expect(() =>
      store.observe('s1', { observedAt: 180_000, receivedAt: 180_000, used: 0, total: 0 }),
    ).toThrow('Invalid capacity observation');
    expect(() => store.history('s1', 0, 1, 1002)).toThrow('Invalid capacity history range');
  });
});

it('breaks a pending threshold streak when a collection fails', () => {
  const store = createCapacityStore(sqlite);
  store.register(series);
  store.configure('s1', policy, 0);
  store.observe('s1', { observedAt: 0, receivedAt: 0, used: 95, total: 100 });
  store.markUnavailable('s1', 60_000);
  store.observe('s1', { observedAt: 120_000, receivedAt: 120_000, used: 95, total: 100 });
  expect(sqlite.prepare('SELECT COUNT(*) AS n FROM capacity_incidents').get()).toEqual({ n: 0 });
  store.observe('s1', { observedAt: 180_000, receivedAt: 180_000, used: 95, total: 100 });
  store.observe('s1', { observedAt: 240_000, receivedAt: 240_000, used: 95, total: 100 });
  expect(sqlite.prepare('SELECT severity FROM capacity_incidents').get()).toEqual({
    severity: 'critical',
  });
});
