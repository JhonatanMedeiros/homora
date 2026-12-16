import { afterAll, expect, it } from 'vitest';
import { createAppTestContext } from '../../../test-support/app-test-context.js';

const context = await createAppTestContext();
afterAll(() => context.close());

it('round-trips portable configuration without credentials or history and requires a new token', async () => {
  const { app, cookie } = context;
  const headers = { cookie, origin: 'http://localhost:5173' };
  const { source, exported, serviceId } = await exportPortableHeartbeat();
  const payload = { source: 'homora', content: exported.body };
  const preview = await app.inject({
    method: 'POST',
    url: '/api/config/import/preview',
    headers,
    payload,
  });
  expect(preview.statusCode).toBe(200);
  const plan = preview.json() as { version: number; plan: { summary: { newHeartbeats: number } } };
  expect(plan.plan.summary.newHeartbeats).toBe(1);
  const applied = await app.inject({
    method: 'POST',
    url: '/api/config/import/apply',
    headers,
    payload: { ...payload, expectedVersion: plan.version },
  });
  expect(applied.statusCode).toBe(200);
  expect(applied.json()).toMatchObject({ heartbeatsCreated: 1 });
  await verifyImportedHeartbeat(source.token, serviceId);
  const repeated = await app.inject({
    method: 'POST',
    url: '/api/config/import/preview',
    headers,
    payload,
  });
  expect(repeated.json()).toMatchObject({
    plan: { summary: { newHeartbeats: 0 }, heartbeats: [{ status: 'duplicate' }] },
  });
});

async function createPortableService() {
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
  return serviceId;
}

async function exportPortableHeartbeat() {
  const { app, cookie } = context;
  const headers = { cookie, origin: 'http://localhost:5173' };
  const serviceId = await createPortableService();
  const created = await app.inject({
    method: 'POST',
    url: '/api/heartbeats',
    headers,
    payload: {
      name: 'Portable job',
      serviceId,
      schedule: { kind: 'interval', intervalMs: 60_000, anchor: 0 },
      toleranceMs: 60_000,
      maxRuntimeMs: null,
      isPublic: true,
    },
  });
  expect(created.statusCode).toBe(201);
  const source = created.json() as { heartbeat: { id: number }; token: string };
  const signal = await app.inject({
    method: 'POST',
    url: `/api/heartbeats/${source.heartbeat.id}/events`,
    headers: { authorization: `Bearer ${source.token}` },
    payload: { type: 'signal', eventId: 'event-a', message: 'private message' },
  });
  expect(signal.statusCode).toBe(200);
  const exported = await app.inject({
    method: 'GET',
    url: '/api/config/export?format=json',
    headers,
  });
  expect(exported.statusCode).toBe(200);
  expect(exported.body).not.toContain(source.token);
  expect(exported.body).not.toContain('private message');
  expect(exported.json()).toMatchObject({
    version: 9,
    heartbeats: [
      { name: 'Portable job', service: { category: 'Lab', url: 'https://example.test/' } },
    ],
  });
  expect(exported.json().heartbeats[0]).not.toHaveProperty('serviceId');
  expect(
    await app.inject({ method: 'DELETE', url: `/api/heartbeats/${source.heartbeat.id}`, headers }),
  ).toMatchObject({ statusCode: 204 });
  return { source, exported, serviceId };
}

async function verifyImportedHeartbeat(sourceToken: string, serviceId: number) {
  const { app, cookie } = context;
  const headers = { cookie, origin: 'http://localhost:5173' };
  const list = await app.inject({ method: 'GET', url: '/api/heartbeats', headers });
  const [restored] = list.json() as {
    id: number;
    enabled: boolean;
    isPublic: boolean;
    requiresToken: boolean;
  }[];
  expect(restored).toMatchObject({
    enabled: false,
    isPublic: false,
    requiresToken: true,
    serviceId,
  });
  const enable = () =>
    app.inject({
      method: 'PUT',
      url: `/api/heartbeats/${restored.id}/enabled`,
      headers,
      payload: { enabled: true },
    });
  expect((await enable()).statusCode).toBe(409);
  const rotated = await app.inject({
    method: 'POST',
    url: `/api/heartbeats/${restored.id}/token`,
    headers,
  });
  const newToken = (rotated.json() as { token: string }).token;
  expect(newToken).not.toBe(sourceToken);
  expect((await enable()).statusCode).toBe(200);
  expect(
    (
      await app.inject({
        method: 'POST',
        url: `/api/heartbeats/${restored.id}/events`,
        headers: { authorization: `Bearer ${newToken}` },
        payload: { type: 'signal', eventId: 'event-b' },
      })
    ).statusCode,
  ).toBe(200);
}
