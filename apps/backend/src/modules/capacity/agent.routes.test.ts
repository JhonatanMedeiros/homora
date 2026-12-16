import { expect, it } from 'vitest';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { createTestSession } from '../../test-support/test-auth.js';
import { createApp } from '../../app.js';
import { createCapacityStore } from './storage/store.js';

function seriesInput(sourceId: string, now: number) {
  return {
    id: 'series',
    sourceKind: 'agent',
    sourceId: sourceId,
    resourceKey: 'host',
    resourceName: 'Host',
    metric: 'memory',
    unit: 'bytes',
    generation: 1,
    intervalMs: 60_000,
    createdAt: now,
  } as const;
}

it('accepts bounded reports only from the enabled source token and rejects browser origins', async () => {
  const db = createDatabase(':memory:');
  const { auth, cookie } = await createTestSession();
  const app = createApp(db.db, 5173, auth);
  try {
    const origin = 'http://localhost:5173';
    const created = await app.inject({
      method: 'POST',
      url: '/api/discovery/sources',
      headers: { origin, cookie },
      payload: { name: 'Agent' },
    });
    const source = created.json<{ id: string; token: string }>();
    const now = Date.now();
    const body = {
      version: 1,
      observedAt: now,
      intervalMs: 60_000,
      readings: [{ key: 'host', metric: 'memory', used: 70, total: 100 }],
    };
    const send = (token: string, headers: Record<string, string> = {}, payload: unknown = body) =>
      app.inject({
        method: 'POST',
        url: '/docker-push/capacity',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
          ...headers,
        },
        payload: JSON.stringify(payload),
      });
    expect((await send('f'.repeat(64))).statusCode).toBe(401);
    expect((await send(source.token, { origin })).statusCode).toBe(403);
    expect((await send(source.token)).statusCode).toBe(403);
    createCapacityStore(getSqliteHandle(db.db)).register(seriesInput(source.id, now));
    expect((await send(source.token, {}, { ...body, extra: true })).statusCode).toBe(400);
    expect((await send(source.token)).statusCode).toBe(204);
    expect(getSqliteHandle(db.db).prepare('SELECT used,total FROM capacity_samples').all()).toEqual(
      [{ used: 70, total: 100 }],
    );
  } finally {
    await app.close();
    db.close();
  }
});
