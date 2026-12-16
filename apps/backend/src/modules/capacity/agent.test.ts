import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { createCapacityStore } from './storage/store.js';
import { ingestAgentCapacity } from './agent.js';

const testSeries = {
  id: 's',
  sourceKind: 'agent',
  sourceId: 'source',
  resourceKey: 'host',
  resourceName: 'Host',
  metric: 'memory',
  unit: 'bytes',
  generation: 1,
  intervalMs: 60_000,
  createdAt: 0,
} as const;

it('accepts only selected metrics for an active source and never stores paths or unselected readings', () => {
  const database = createDatabase(':memory:');
  try {
    const sqlite = getSqliteHandle(database.db);
    const token = 'a'.repeat(64);
    const hash = createHash('sha256').update(token).digest('hex');
    sqlite
      .prepare('INSERT INTO docker_push_sources(id,name,token_hash,created_at) VALUES(?,?,?,?)')
      .run('source', 'Agent', hash, 0);
    const store = createCapacityStore(sqlite);
    const payload = {
      version: 1,
      observedAt: 60_000,
      intervalMs: 60_000,
      readings: [
        { key: 'host', metric: 'memory', used: 70, total: 100 },
        { key: 'other', metric: 'disk', used: 50, total: 100 },
      ],
    };
    expect(ingestAgentCapacity(sqlite, token, payload, 60_000)).toBe('disabled');
    store.register(testSeries);
    expect(ingestAgentCapacity(sqlite, 'b'.repeat(64), payload, 60_000)).toBe('unauthorized');
    expect(
      ingestAgentCapacity(
        sqlite,
        token,
        { ...payload, readings: [...payload.readings, payload.readings[0]] },
        60_000,
      ),
    ).toBe('invalid');
    expect(ingestAgentCapacity(sqlite, token, { ...payload, path: '/secret' }, 60_000)).toBe(
      'invalid',
    );
    expect(ingestAgentCapacity(sqlite, token, payload, 60_000)).toBe('ok');
    expect(store.history('s', 0, 100_000)).toMatchObject([{ used: 70, total: 100 }]);
    expect(sqlite.prepare('SELECT COUNT(*) AS n FROM capacity_samples').get()).toEqual({ n: 1 });
    sqlite.exec("UPDATE docker_push_sources SET revoked=1 WHERE id='source'");
    expect(ingestAgentCapacity(sqlite, token, payload, 60_000)).toBe('unauthorized');
  } finally {
    database.close();
  }
});
