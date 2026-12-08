import { expect, it } from 'vitest';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { createCapacityStore } from './store.js';
import { maintainCapacity } from './retention.js';

it('rolls up gaps with coverage before pruning and resumes from its committed watermark', () => {
  const database = createDatabase(':memory:');
  try {
    const sqlite = getSqliteHandle(database.db);
    const store = createCapacityStore(sqlite);
    store.register({
      id: 's',
      sourceKind: 'test',
      sourceId: '1',
      resourceKey: '/',
      resourceName: 'Root',
      metric: 'disk',
      unit: 'bytes',
      generation: 1,
      intervalMs: 60_000,
      createdAt: 0,
    });
    for (const observedAt of [0, 120_000])
      store.observe('s', { observedAt, receivedAt: observedAt, used: 50, total: 100 });
    const now = 8 * 86_400_000;
    expect(maintainCapacity(sqlite, 's', now, 1)).toBe(1);
    expect(
      sqlite
        .prepare(
          'SELECT count, expected, used_sum FROM capacity_buckets WHERE resolution_ms=3600000',
        )
        .get(),
    ).toEqual({ count: 2, expected: 60, used_sum: 100 });
    expect(sqlite.prepare('SELECT COUNT(*) AS n FROM capacity_samples').get()).toEqual({ n: 0 });
    expect(() =>
      store.observe('s', { observedAt: 180_000, receivedAt: 180_000, used: 1, total: 100 }),
    ).toThrow('Capacity observation too old');
    expect(maintainCapacity(sqlite, 's', now, 24)).toBe(24);
    expect(
      sqlite
        .prepare(
          'SELECT count, expected, used_sum FROM capacity_buckets WHERE resolution_ms=86400000',
        )
        .get(),
    ).toEqual({ count: 2, expected: 1440, used_sum: 100 });
    expect(
      sqlite.prepare('SELECT hourly_through, daily_through FROM capacity_series').get(),
    ).toEqual({ hourly_through: 86_400_000, daily_through: 86_400_000 });
  } finally {
    database.close();
  }
});
