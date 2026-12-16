import { afterAll, expect, it } from 'vitest';
import { createAppTestContext } from '../../../test-support/app-test-context.js';

const context = await createAppTestContext();
afterAll(() => context.close());

it('includes passive state in monitoring widgets without inventing availability', async () => {
  const { app, cookie } = context;
  const headers = { cookie, origin: 'http://localhost:5173' };
  const created = await app.inject({
    method: 'POST',
    url: '/api/heartbeats',
    headers,
    payload: {
      name: 'Archive job',
      schedule: { kind: 'interval', intervalMs: 60_000, anchor: 0 },
      toleranceMs: 60_000,
      maxRuntimeMs: null,
    },
  });
  expect(created.statusCode).toBe(201);
  const { heartbeat, token } = created.json() as { heartbeat: { id: number }; token: string };
  expect(
    (
      await app.inject({
        method: 'POST',
        url: `/api/heartbeats/${heartbeat.id}/events`,
        headers: { authorization: `Bearer ${token}` },
        payload: { type: 'failure', eventId: 'failure-a' },
      })
    ).statusCode,
  ).toBe(200);
  const problems = await app.inject({ url: '/api/widget-sources/monitoring/problems', headers });
  expect(problems.statusCode).toBe(200);
  expect(problems.json()).toMatchObject({
    items: [{ id: heartbeat.id, name: 'Archive job', state: 'down', isHeartbeat: true }],
  });
  const availability = await app.inject({
    url: '/api/widget-sources/monitoring/availability?target=Archive%20job',
    headers,
  });
  expect(availability.statusCode).toBe(200);
  expect(availability.json()).toMatchObject({
    target: { id: heartbeat.id, state: 'down', isHeartbeat: true, uptimePct: null, checks: 0 },
  });
  expect(availability.body).not.toContain(token);
});
