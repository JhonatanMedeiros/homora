import { afterAll, expect, it } from 'vitest';
import { createAppTestContext } from '../../../test-support/app-test-context.js';

const context = await createAppTestContext();
afterAll(() => context.close());

async function createLinkedFixture() {
  const { app, cookie } = context;
  const headers = { cookie, origin: 'http://localhost:5173' };
  const service = await app.inject({
    method: 'POST',
    url: '/api/services',
    headers,
    payload: {
      name: 'Application',
      category: 'Lab',
      url: 'https://example.test',
      description: '',
    },
  });
  expect(service.statusCode).toBe(201);
  const { id: serviceId } = service.json() as { id: number };
  const input = {
    name: 'Job',
    serviceId,
    schedule: { kind: 'interval', intervalMs: 60_000, anchor: 0 },
    toleranceMs: 10_000,
    maxRuntimeMs: null,
  };
  const invalid = await app.inject({
    method: 'POST',
    url: '/api/heartbeats',
    headers,
    payload: { ...input, serviceId: 999999 },
  });
  expect(invalid.statusCode).toBe(400);
  const created = await app.inject({
    method: 'POST',
    url: '/api/heartbeats',
    headers,
    payload: input,
  });
  expect(created.statusCode).toBe(201);
  const { heartbeat, token } = created.json() as {
    heartbeat: { id: number; serviceId: number };
    token: string;
  };
  expect(heartbeat.serviceId).toBe(serviceId);
  return { app, headers, serviceId, input, heartbeat, token };
}

it('validates a linked service and keeps the heartbeat when the service is deleted', async () => {
  const { app, headers, serviceId, heartbeat, token } = await createLinkedFixture();
  const links = await app.inject({ url: '/api/heartbeats/links', headers });
  expect(links.json()).toMatchObject([
    { id: heartbeat.id, serviceId, name: 'Job', status: 'waiting' },
  ]);
  expect(links.body).not.toContain(token);
  expect(
    (await app.inject({ method: 'DELETE', url: `/api/services/${serviceId}`, headers })).statusCode,
  ).toBe(200);
  const remaining = await app.inject({ url: `/api/heartbeats/${heartbeat.id}`, headers });
  expect(remaining.json()).toMatchObject({ id: heartbeat.id, serviceId: null });
  expect((await app.inject({ url: '/api/heartbeats/links', headers })).json()).toEqual([]);
});
