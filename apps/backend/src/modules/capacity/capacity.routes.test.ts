import { expect, it } from 'vitest';
import { createDatabase } from '@homora/db';
import { createTestSession } from '../../test-support/test-auth.js';
import { createApp } from '../../app.js';

type App = ReturnType<typeof createApp>;
type Headers = { origin: string; cookie: string };
function makeBody(sourceId: string) {
  return {
    sourceKind: 'agent',
    sourceId: sourceId,
    resourceKey: 'host',
    resourceName: 'Host memory',
    metric: 'memory',
    intervalMs: 60_000,
  };
}
async function createSeries(app: App, headers: Headers) {
  const source = (
    await app.inject({
      method: 'POST',
      url: '/api/discovery/sources',
      headers,
      payload: { name: 'Agent' },
    })
  ).json<{ id: string; token: string }>();
  const body = makeBody(source.id);
  expect((await app.inject({ method: 'GET', url: '/api/capacity/series' })).statusCode).toBe(401);
  expect(
    (
      await app.inject({
        method: 'POST',
        url: '/api/capacity/series',
        headers: { origin: headers.origin },
        payload: body,
      })
    ).statusCode,
  ).toBe(401);
  const created = await app.inject({
    method: 'POST',
    url: '/api/capacity/series',
    headers,
    payload: body,
  });
  expect(created.statusCode).toBe(201);
  const { id } = created.json<{ id: string }>();
  expect(
    (await app.inject({ method: 'POST', url: '/api/capacity/series', headers, payload: body }))
      .statusCode,
  ).toBe(409);
  const list = (await app.inject({ method: 'GET', url: '/api/capacity/series', headers })).json();
  expect(list.series).toEqual([
    expect.objectContaining({
      id,
      freshness: 'unavailable',
      severity: null,
      last: null,
      policy: null,
    }),
  ]);
  return { id, source, body };
}
async function configureRule(app: App, headers: Headers, id: string) {
  const rule = {
    attention: 80,
    critical: 90,
    attentionRecovery: 75,
    criticalRecovery: 85,
    enterMs: 120_000,
    recoverMs: 120_000,
    intervalMs: 60_000,
  };
  expect(
    (
      await app.inject({
        method: 'PUT',
        url: `/api/capacity/series/${id}/rule`,
        headers,
        payload: { ...rule, critical: 70 },
      })
    ).statusCode,
  ).toBe(400);
  expect(
    (
      await app.inject({
        method: 'PUT',
        url: `/api/capacity/series/${id}/rule`,
        headers,
        payload: rule,
      })
    ).json(),
  ).toEqual({ revision: 1 });
}
async function verifyZeroAndHistory(app: App, headers: Headers, id: string, token: string) {
  const observedAt = Date.now() - 5000;
  const push = await app.inject({
    method: 'POST',
    url: '/docker-push/capacity',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    payload: {
      version: 1,
      observedAt,
      intervalMs: 60_000,
      readings: [{ key: 'host', metric: 'memory', used: 0, total: 100 }],
    },
  });
  expect(push.statusCode).toBe(204);
  const after = (await app.inject({ method: 'GET', url: '/api/capacity/series', headers })).json();
  expect(after.series[0]).toMatchObject({
    freshness: 'fresh',
    severity: 'normal',
    last: { used: 0, total: 100 },
  });
  const history = await app.inject({
    method: 'GET',
    url: `/api/capacity/series/${id}/history?from=0&to=${observedAt}`,
    headers,
  });
  // The query is bounded to seven days.
  expect(history.statusCode).toBe(400);
  const bounded = await app.inject({
    method: 'GET',
    url: `/api/capacity/series/${id}/history?from=${observedAt - 1000}&to=${observedAt}`,
    headers,
  });
  expect(bounded.json()).toEqual({
    points: [{ at: observedAt, used: 0, total: 100 }],
    buckets: [],
    resolution: 'raw',
    truncated: false,
  });
  return observedAt;
}
async function verifyMissing(app: App, headers: Headers, token: string, observedAt: number) {
  const missing = await app.inject({
    method: 'POST',
    url: '/docker-push/capacity',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    payload: { version: 1, observedAt: observedAt + 1000, intervalMs: 60_000, readings: [] },
  });
  expect(missing.statusCode).toBe(204);
  const unavailable = (
    await app.inject({ method: 'GET', url: '/api/capacity/series', headers })
  ).json();
  expect(unavailable.series[0]).toMatchObject({
    freshness: 'unavailable',
    lastAttemptAt: observedAt + 1000,
    severity: 'normal',
    last: { used: 0, total: 100 },
  });
}
async function retireAndRecreate(app: App, headers: Headers, id: string, sourceId: string) {
  expect(
    (await app.inject({ method: 'DELETE', url: `/api/capacity/series/${id}/rule`, headers }))
      .statusCode,
  ).toBe(204);
  expect(
    (await app.inject({ method: 'DELETE', url: `/api/capacity/series/${id}`, headers })).statusCode,
  ).toBe(204);
  expect(
    (await app.inject({ method: 'GET', url: '/api/capacity/series', headers })).json(),
  ).toEqual({ series: [] });
  const recreated = await app.inject({
    method: 'POST',
    url: '/api/capacity/series',
    headers,
    payload: makeBody(sourceId),
  });
  expect(recreated.statusCode).toBe(201);
  expect(recreated.json().id).not.toBe(id);
}

it('requires a session to enable a source and keeps unknown data distinct from zero', async () => {
  const db = createDatabase(':memory:');
  const { auth, cookie } = await createTestSession();
  const app = createApp(db.db, 5173, auth);
  try {
    const origin = 'http://localhost:5173';
    const headers = { origin, cookie };
    const { id, source } = await createSeries(app, headers);
    await configureRule(app, headers, id);
    const observedAt = await verifyZeroAndHistory(app, headers, id, source.token);
    await verifyMissing(app, headers, source.token, observedAt);
    await retireAndRecreate(app, headers, id, source.id);
    expect(id).toBeTruthy();
  } finally {
    await app.close();
    db.close();
  }
});
