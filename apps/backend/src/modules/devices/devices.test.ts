import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEVICE_LIMIT } from '@homora/shared';
import type { DeviceStatus } from '@homora/device-contract';
import { createAppTestContext } from '../../test-support/app-test-context.js';

const origin = 'http://localhost:5173';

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
    expect(status.json().features).not.toContain('hosts');
    expect((await read('/api/device/hosts', authorization)).json()).toMatchObject({
      version: 1,
      hosts: [],
      attention: [],
      problems: [],
    });
    expect((await read('/api/device/hosts')).statusCode).toBe(401);
    await Promise.all(
      ['/api/services', '/api/devices', '/api/connections'].map(async (url) => {
        expect((await read(url, authorization)).statusCode).toBe(401);
      }),
    );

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

  it('reads outages and maintenance of the cards', async () => {
    const headers = { origin, cookie: context.cookie };
    // The monitor checks a new card at once. A private address without consent is refused before
    // any network call, so no real lookup can fail and open an incident while the test reads.
    const { id } = (
      await context.app.inject({
        method: 'POST',
        url: '/api/services',
        headers,
        payload: { name: 'Backup', url: 'http://10.0.0.20', category: 'Home' },
      })
    ).json<{ id: number }>();
    const startsAt = Date.now() + 3_600_000;
    const scheduled = await context.app.inject({
      method: 'POST',
      url: `/api/services/${id}/maintenance`,
      headers,
      payload: { startsAt, endsAt: startsAt + 3_600_000, note: 'private note' },
    });
    expect(scheduled.statusCode).toBe(201);
    const device = (await create('Incidents')).json<{ id: string; token: string }>();
    const response = await read('/api/device/incidents', `Bearer ${device.token}`);
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      incidents: [],
      maintenance: [{ serviceId: id, serviceName: 'Backup' }],
    });
    expect(response.body).not.toContain('private note');
    expect((await read('/api/device/incidents')).statusCode).toBe(401);
    expect((await read('/api/maintenance', `Bearer ${device.token}`)).statusCode).toBe(401);
    await context.app.inject({ method: 'DELETE', url: `/api/devices/${device.id}`, headers });
    await context.app.inject({ method: 'DELETE', url: `/api/services/${id}`, headers });
  });

  it('reads the detail of a card, and no web route about it', async () => {
    const headers = { origin, cookie: context.cookie };
    // A private address without consent is refused before any lookup: a public one would be
    // checked at once and could open an incident before the detail is read.
    const { id } = (
      await context.app.inject({
        method: 'POST',
        url: '/api/services',
        headers,
        payload: { name: 'Photos', url: 'http://10.0.0.21', category: 'Home' },
      })
    ).json<{ id: number }>();
    const device = (await create('Detail')).json<{ id: string; token: string }>();
    const authorization = `Bearer ${device.token}`;
    const detail = await read(`/api/device/services/${id}?range=7d`, authorization);
    expect(detail.statusCode).toBe(200);
    expect(detail.json()).toMatchObject({
      serviceId: id,
      range: '7d',
      uptimePct: null,
      incidents: [],
    });
    expect(detail.json().slots.every((slot: { status: string }) => slot.status === 'unknown')).toBe(
      true,
    );
    expect(detail.body).not.toContain('10.0.0.21');
    expect((await read(`/api/device/services/${id}`, authorization)).json().range).toBe('24h');
    expect((await read('/api/device/services/999999', authorization)).statusCode).toBe(404);
    await Promise.all(
      [`/api/device/services/x`, `/api/device/services/${id}?range=1y`].map(async (url) => {
        expect((await read(url, authorization)).statusCode).toBe(400);
      }),
    );
    await Promise.all(
      [
        `/api/device/services/${id}/uptime`,
        `/api/services/${id}/uptime`,
        `/api/services/${id}/incidents`,
      ].map(async (url) => {
        expect((await read(url, authorization)).statusCode).toBe(401);
      }),
    );
    expect((await read(`/api/device/services/${id}`)).statusCode).toBe(401);
    const session = await context.app.inject({
      method: 'GET',
      url: `/api/device/services/${id}`,
      headers: { cookie: context.cookie },
    });
    expect(session.statusCode).toBe(401);
    await context.app.inject({ method: 'DELETE', url: `/api/devices/${device.id}`, headers });
    expect((await read(`/api/device/services/${id}`, authorization)).statusCode).toBe(401);
    await context.app.inject({ method: 'DELETE', url: `/api/services/${id}`, headers });
  });

  it('reads cards with their group and address, never how they are checked', async () => {
    const headers = { origin, cookie: context.cookie };
    const created = await context.app.inject({
      method: 'POST',
      url: '/api/services',
      headers,
      payload: {
        name: 'Media',
        url: 'https://media.example.com',
        category: 'Home',
        description: 'Private note',
        checkUrl: 'http://check.internal.example.com/health',
        links: [{ url: 'http://192.168.1.10' }],
      },
    });
    expect(created.statusCode).toBe(201);
    const { id } = created.json<{ id: number }>();
    await context.app.inject({
      method: 'PUT',
      url: `/api/services/${id}/pin`,
      headers,
      payload: { pinned: true },
    });
    const device = (await create('Cards')).json<{ id: string; token: string }>();
    const response = await read('/api/device/status', `Bearer ${device.token}`);
    await context.app.inject({ method: 'DELETE', url: `/api/devices/${device.id}`, headers });
    const status = response.json<DeviceStatus>();
    expect(status.groups).toEqual([{ id: expect.any(Number), name: 'Home' }]);
    expect(status.services).toEqual([
      expect.objectContaining({
        name: 'Media',
        groupId: status.groups[0]?.id,
        pinned: true,
        url: 'https://media.example.com/',
        links: [{ name: '', type: null, url: 'http://192.168.1.10/' }],
      }),
    ]);
    expect(response.body).not.toContain('check.internal');
    expect(response.body).not.toContain('Private note');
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

  it('adds up the connectivity references without naming or addressing them', async () => {
    // Another test leaves the installation at the token limit.
    const { devices } = (
      await context.app.inject({
        method: 'GET',
        url: '/api/devices',
        headers: { cookie: context.cookie },
      })
    ).json<{ devices: { id: string }[] }>();
    await context.app.inject({
      method: 'DELETE',
      url: `/api/devices/${devices[0]?.id ?? ''}`,
      headers: { origin, cookie: context.cookie },
    });
    const { token } = (await create('Phone')).json<{ token: string }>();
    const before = await read('/api/device/status', `Bearer ${token}`);
    expect(before.statusCode).toBe(200);
    expect(before.json<DeviceStatus>().network).toEqual({ links: [] });

    // A private address without consent is refused before any network call.
    const probe = await context.app.inject({
      method: 'POST',
      url: '/api/probes',
      headers: { origin, cookie: context.cookie },
      payload: {
        name: 'Office gateway 192.168.50.1',
        checkType: 'http',
        address: 'http://192.168.50.1:8080',
        connectivityReference: true,
      },
    });
    expect(probe.statusCode, probe.body).toBeLessThan(300);

    const status = await read('/api/device/status', `Bearer ${token}`);
    expect(status.json<DeviceStatus>().features).toContain('network');
    expect(status.json<DeviceStatus>().network?.links).toEqual([
      expect.objectContaining({ kind: 'local', total: 1, answering: 0 }),
    ]);
    expect(status.body).not.toMatch(/gateway|192\.168\.50\.1|8080/i);
  });
});
