import { expect, it } from 'vitest';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { createCapacityStore } from './storage/store.js';
import { retireCapacitySource } from './source-lifecycle.js';

const testSeries = {
  id: 's',
  sourceKind: 'integration-host',
  sourceId: '1',
  resourceKey: 'node:pve',
  resourceName: 'Node',
  metric: 'disk',
  unit: 'bytes',
  generation: 1,
  intervalMs: 60_000,
  createdAt: 0,
} as const;

it('retires source rules and cancels unsent alerts without sending a recovery', () => {
  const database = createDatabase(':memory:');
  try {
    const db = getSqliteHandle(database.db);
    db.exec(
      "INSERT INTO notification_channels(id,name,type,secret,created_at) VALUES(1,'Test','webhook','sealed','2026-01-01')",
    );
    const store = createCapacityStore(db);
    store.register(testSeries);
    store.configure(
      's',
      {
        attention: 80,
        critical: 90,
        attentionRecovery: 75,
        criticalRecovery: 85,
        enterMs: 0,
        recoverMs: 0,
        intervalMs: 60_000,
      },
      0,
    );
    store.observe('s', { observedAt: 60_000, receivedAt: 60_000, used: 95, total: 100 });
    expect(retireCapacitySource(db, 'integration-host', '1', 'source-changed', 120_000)).toBe(1);
    expect(db.prepare('SELECT ended_at, disposition FROM capacity_incidents').get()).toEqual({
      ended_at: 120_000,
      disposition: 'source-changed',
    });
    expect(db.prepare('SELECT status FROM capacity_deliveries').get()).toEqual({
      status: 'cancelled',
    });
    expect(db.prepare('SELECT severity FROM capacity_transitions').all()).toEqual([
      { severity: 'critical' },
    ]);
    expect(db.prepare('SELECT retired_at FROM capacity_series').get()).toEqual({
      retired_at: 120_000,
    });
    expect(retireCapacitySource(db, 'integration-host', '1', 'source-changed', 180_000)).toBe(0);
  } finally {
    database.close();
  }
});
