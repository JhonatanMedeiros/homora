import { expect, it } from 'vitest';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { deviceCapacity } from './device.js';
import { createCapacityStore } from './storage/store.js';

it('projects bounded capacity for devices while preserving unknown values and last-read age', () => {
  const database = createDatabase(':memory:');
  try {
    const db = getSqliteHandle(database.db);
    const store = createCapacityStore(db);
    const common = {
      sourceKind: 'agent',
      sourceId: 'private-source',
      resourceKey: 'host',
      resourceName: 'Server',
      generation: 1,
      intervalMs: 60_000,
      createdAt: 0,
    };
    store.register({ ...common, id: 'a', metric: 'memory', unit: 'bytes' });
    store.register({ ...common, id: 'b', metric: 'cpu', unit: 'fraction' });
    store.observe('a', { observedAt: 60_000, receivedAt: 60_000, used: 40, total: 100 });
    store.markUnavailable('a', 120_000);
    const response = deviceCapacity(db, 120_000);
    expect(response.items).toEqual(
      expect.arrayContaining([
        {
          id: 'a',
          name: 'Server',
          metric: 'memory',
          freshness: 'unavailable',
          severity: null,
          percent: 40,
          observedAt: '1970-01-01T00:01:00.000Z',
        },
        {
          id: 'b',
          name: 'Server',
          metric: 'cpu',
          freshness: 'unavailable',
          severity: null,
          percent: null,
          observedAt: null,
        },
      ]),
    );
    expect(JSON.stringify(response)).not.toContain('private-source');
  } finally {
    database.close();
  }
});
