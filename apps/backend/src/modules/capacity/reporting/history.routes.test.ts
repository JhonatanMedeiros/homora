import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { createApp } from '../../../app.js';
import { createTestSession } from '../../../test-support/test-auth.js';
import { createCapacityStore } from '../storage/store.js';

function seriesInput(id: string, sourceId: string, now: number) {
  return {
    id,
    sourceKind: 'agent',
    sourceId: sourceId,
    resourceKey: 'host',
    resourceName: 'Synthetic',
    metric: 'memory',
    unit: 'bytes',
    generation: 1,
    intervalMs: 60_000,
    createdAt: now - 1001 * 60_000,
  } as const;
}

it('reports truncation only when another raw observation exists', async () => {
  const database = createDatabase(':memory:');
  const { auth, cookie } = await createTestSession();
  const app = createApp(database.db, 5173, auth);
  try {
    const headers = { origin: 'http://localhost:5173', cookie };
    const source = (
      await app.inject({
        method: 'POST',
        url: '/api/discovery/sources',
        headers,
        payload: { name: 'Synthetic agent' },
      })
    ).json<{ id: string }>();
    const sqlite = getSqliteHandle(database.db);
    const id = randomUUID();
    const now = Date.now();
    createCapacityStore(sqlite).register(seriesInput(id, source.id, now));
    const insert = sqlite.prepare(
      'INSERT INTO capacity_samples(series_id,observed_at,received_at,used,total) VALUES(?,?,?,?,?)',
    );
    for (let i = 0; i < 1001; i++) insert.run(id, now - i * 60_000, now - i * 60_000, 50, 100);
    const url = `/api/capacity/series/${id}/history`;
    const get = async (from: number) =>
      (
        await app.inject({
          method: 'GET',
          url: `${url}?resolution=raw&from=${from}&to=${now}`,
          headers,
        })
      ).json();
    const exactly = await get(now - 999 * 60_000);
    expect(exactly.points).toHaveLength(1000);
    expect(exactly.truncated).toBe(false);
    const more = await get(now - 1000 * 60_000);
    expect(more.points).toHaveLength(1000);
    expect(more.truncated).toBe(true);
  } finally {
    await app.close();
    database.close();
  }
});
