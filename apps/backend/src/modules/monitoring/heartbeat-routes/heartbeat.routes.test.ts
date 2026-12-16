import { afterAll, expect, it } from 'vitest';
import { createAppTestContext } from '../../../test-support/app-test-context.js';

const context = await createAppTestContext();
afterAll(() => context.close());

async function createTestHeartbeat() {
  const { app, cookie } = context;
  const headers = { cookie, origin: 'http://localhost:5173' };
  const body = {
    name: 'Backup',
    schedule: { kind: 'interval', intervalMs: 60_000, anchor: 0 },
    toleranceMs: 10_000,
    maxRuntimeMs: 60_000,
  };
  const create = await app.inject({
    method: 'POST',
    url: '/api/heartbeats',
    headers,
    payload: body,
  });
  expect(create.statusCode).toBe(201);
  expect(create.headers['cache-control']).toBe('no-store');
  const { heartbeat, token } = create.json() as { heartbeat: { id: number }; token: string };
  return { heartbeat, token };
}

it('keeps administration session-protected and accepts only the heartbeat token for machine events', async () => {
  const { app, cookie } = context;
  const headers = { cookie, origin: 'http://localhost:5173' };
  expect((await app.inject({ method: 'GET', url: '/api/heartbeats' })).statusCode).toBe(401);
  const { heartbeat, token } = await createTestHeartbeat();
  const path = `/api/heartbeats/${heartbeat.id}/events`;
  const send = (credential: string, payload: Record<string, string>) =>
    app.inject({
      method: 'POST',
      url: path,
      headers: { authorization: `Bearer ${credential}` },
      payload,
    });
  const event = { type: 'signal', eventId: 'event-1' };
  expect((await send('bad', event)).statusCode).toBe(401);
  expect(
    (
      await app.inject({
        method: 'POST',
        url: '/api/heartbeats/999999/events',
        headers: { authorization: `Bearer ${token}` },
        payload: event,
      })
    ).statusCode,
  ).toBe(401);
  expect((await send(token, event)).statusCode).toBe(200);
  expect((await send(token, event)).statusCode).toBe(200);
  expect((await send(token, { ...event, message: 'different' })).statusCode).toBe(409);
  const list = await app.inject({ method: 'GET', url: '/api/heartbeats', headers });
  expect(list.statusCode).toBe(200);
  expect(list.body).not.toContain(token);
  const rotate = await app.inject({
    method: 'POST',
    url: `/api/heartbeats/${heartbeat.id}/token`,
    headers,
  });
  expect(rotate.statusCode).toBe(200);
  const rotated = rotate.json() as { token: string };
  expect((await send(token, { ...event, eventId: 'event-2' })).statusCode).toBe(401);
  expect((await send(rotated.token, { ...event, eventId: 'event-2' })).statusCode).toBe(200);
});

it('serializes concurrent retries and keeps independent run outcomes', async () => {
  const { app, cookie } = context;
  const { heartbeat, token } = await createTestHeartbeat();
  const path = `/api/heartbeats/${heartbeat.id}/events`;
  const send = (payload: object) =>
    app.inject({
      method: 'POST',
      url: path,
      headers: { authorization: `Bearer ${token}` },
      payload,
    });
  const starts = ['a', 'b'].flatMap((runId) =>
    Array.from({ length: 3 }, () => send({ type: 'start', runId, eventId: `start-${runId}` })),
  );
  expect((await Promise.all(starts)).map((response) => response.statusCode)).toEqual([
    200, 200, 200, 200, 200, 200,
  ]);
  const results = await Promise.all([
    send({ type: 'failure', runId: 'a', eventId: 'fail-a' }),
    send({ type: 'success', runId: 'b', eventId: 'success-b' }),
  ]);
  expect(results.map((response) => response.statusCode)).toEqual([200, 200]);
  const headers = { cookie, origin: 'http://localhost:5173' };
  const detail = await app.inject({ url: `/api/heartbeats/${heartbeat.id}`, headers });
  expect(detail.json()).toMatchObject({
    status: 'failing',
    conditions: [{ kind: 'failure', runId: 'a' }],
  });
  const history = await app.inject({ url: `/api/heartbeats/${heartbeat.id}/events`, headers });
  expect(history.json()).toHaveLength(4);
});
