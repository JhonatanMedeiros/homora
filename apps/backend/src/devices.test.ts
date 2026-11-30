import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEVICE_LIMIT, devicePairing } from '@homora/shared';
import { createAppTestContext } from './app-test-context.js';
import { deviceStatus } from './devices.js';

const origin = 'http://localhost:5173';

// The phone app reads exactly this text (clients/mobile/src/pairing.test.ts).
describe('device pairing code', () => {
  it('keeps its format', () => {
    expect(devicePairing('https://homora.example.com', 'hmd_example')).toBe(
      '{"homora":1,"url":"https://homora.example.com","token":"hmd_example"}',
    );
  });
});

describe('device status', () => {
  it('counts every service and lists the problems first without addresses', () => {
    const services = [
      { id: 1, name: 'Media', url: 'http://media.test/' },
      { id: 2, name: 'Files', url: 'http://files.test/' },
      { id: 3, name: 'Backup', url: 'http://backup.test/' },
    ];
    const status = deviceStatus(
      services,
      {
        1: { status: 'available', lastAttempt: '2026-01-01T00:00:00.000Z', latencyMs: 12 },
        2: {
          status: 'unavailable',
          lastAttempt: '2026-01-01T00:00:00.000Z',
          latencyMs: 900,
          httpStatus: 500,
        },
        3: { status: 'unknown', lastAttempt: null, reason: 'maintenance' },
      },
      { 2: { startedAt: Date.UTC(2025, 11, 31) }, 3: { startedAt: 0 } },
      Date.UTC(2026, 0, 1),
    );
    expect(status.summary).toEqual({ total: 3, online: 1, offline: 1, unknown: 1 });
    expect(status.services.map((service) => service.name)).toEqual(['Files', 'Backup', 'Media']);
    expect(status.services[0]).toEqual({
      id: 2,
      name: 'Files',
      status: 'unavailable',
      maintenance: false,
      lastCheckedAt: '2026-01-01T00:00:00.000Z',
      downSince: '2025-12-31T00:00:00.000Z',
      latencyMs: null,
    });
    expect(status.services[1]).toMatchObject({ maintenance: true, downSince: null });
    expect(JSON.stringify(status)).not.toContain('.test');
  });

  it('reports a service that was never checked as unknown', () => {
    expect(deviceStatus([{ id: 9, name: 'New' }], {}, {}).services[0]).toMatchObject({
      status: 'unknown',
      lastCheckedAt: null,
    });
  });
});

describe('device tokens', () => {
  let context: Awaited<ReturnType<typeof createAppTestContext>>;
  beforeAll(async () => {
    context = await createAppTestContext();
  });
  afterAll(async () => context.close());

  const create = (name: string) =>
    context.app.inject({
      method: 'POST',
      url: '/api/devices',
      headers: { origin, cookie: context.cookie },
      payload: { name },
    });
  const read = (url: string, authorization?: string) =>
    context.app.inject({ method: 'GET', url, headers: authorization ? { authorization } : {} });

  it('needs a web session to manage devices', async () => {
    expect((await read('/api/devices')).statusCode).toBe(401);
    const response = await context.app.inject({
      method: 'POST',
      url: '/api/devices',
      headers: { origin },
      payload: { name: 'Watch' },
    });
    expect(response.statusCode).toBe(401);
  });

  it('reads the status with the token and nothing else, until revoked', async () => {
    const { id, token } = (await create('Watch')).json<{ id: string; token: string }>();
    const authorization = `Bearer ${token}`;
    const status = await read('/api/device/status', authorization);
    expect(status.statusCode).toBe(200);
    expect(status.json()).toMatchObject({ version: 1, summary: { total: 0 }, services: [] });
    expect(status.headers['cache-control']).toBe('no-store');
    for (const url of ['/api/services', '/api/devices', '/api/connections'])
      expect((await read(url, authorization)).statusCode).toBe(401);

    const listed = await context.app.inject({
      method: 'GET',
      url: '/api/devices',
      headers: { cookie: context.cookie },
    });
    expect(listed.body).not.toContain(token);
    expect(listed.json().devices[0]).toMatchObject({ id, name: 'Watch' });
    expect(listed.json().devices[0].lastUsedAt).toEqual(expect.any(Number));

    const revoked = await context.app.inject({
      method: 'DELETE',
      url: `/api/devices/${id}`,
      headers: { origin, cookie: context.cookie },
    });
    expect(revoked.statusCode).toBe(204);
    const activity = await context.app.inject({
      method: 'GET',
      url: '/api/activity',
      headers: { cookie: context.cookie },
    });
    expect(activity.body).toContain('device-create');
    expect(activity.body).toContain('device-revoke');
    expect(activity.body).not.toContain(token);
    expect((await read('/api/device/status', authorization)).statusCode).toBe(401);
  });

  it('rejects a missing token, a wrong token and the web session', async () => {
    expect((await read('/api/device/status')).statusCode).toBe(401);
    expect((await read('/api/device/status', 'Bearer hmd_wrong')).statusCode).toBe(401);
    const session = await context.app.inject({
      method: 'GET',
      url: '/api/device/status',
      headers: { cookie: context.cookie },
    });
    expect(session.statusCode).toBe(401);
  });

  it('validates the name, refuses unknown devices and limits how many exist', async () => {
    expect((await create('   ')).statusCode).toBe(400);
    expect((await create('x'.repeat(61))).statusCode).toBe(400);
    const missing = await context.app.inject({
      method: 'DELETE',
      url: '/api/devices/none',
      headers: { origin, cookie: context.cookie },
    });
    expect(missing.statusCode).toBe(404);
    for (let index = 0; index < DEVICE_LIMIT; index++)
      expect((await create(`Device ${index}`)).statusCode).toBe(201);
    const over = await create('One more');
    expect(over.statusCode).toBe(409);
    expect(over.json().code).toBe('device-limit');
  });
});
