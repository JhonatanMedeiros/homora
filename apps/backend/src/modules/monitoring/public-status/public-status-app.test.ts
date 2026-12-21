import { describe, expect, it, vi } from 'vitest';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { createApp } from '../../../app.js';
import { createTestSession } from '../../../test-support/test-auth.js';
import { createServiceConfiguration } from '../../services/index.js';
import { createObservationStore } from '../observations.js';
import { type ServiceStatus } from '@homora/checks';
import type { Service } from '@homora/shared';
import { createPublicStatus } from './public-status.js';

// The real monitor would probe the fake URLs and overwrite the observations set up below.
// oxlint-disable-next-line typescript/no-floating-promises -- Bun awaits the hoisted mock factory.
vi.mock('../monitor.js', () => ({
  createServiceMonitor: () => ({
    run: async () => {},
    invalidate: async () => {},
    snapshot: () => ({}),
  }),
  startServiceMonitor: () => () => {},
}));

const SECRET_URL = 'https://secret-host.internal.example/admin-panel';
const SECRET_DESCRIPTION = 'private-description-marker';

async function setup() {
  const database = createDatabase(':memory:');
  const { auth, cookie } = createTestSession();
  const app = createApp(database.db, 5173, auth);
  const sqlite = getSqliteHandle(database.db);
  const headers = { origin: 'http://localhost:5173', cookie };
  const create = async (name: string, category = 'Media') =>
    (
      await app.inject({
        method: 'POST',
        url: '/api/services',
        headers,
        payload: { name, url: SECRET_URL, category, description: SECRET_DESCRIPTION },
      })
    ).json<{ id: number }>().id;
  const configuration = createServiceConfiguration(sqlite);
  const store = createObservationStore(sqlite);
  const states: Record<number, ServiceStatus> = {};
  const observe = (
    id: number,
    status: ServiceStatus['status'],
    at = Date.now(),
    reason?: ServiceStatus['reason'],
  ) => {
    states[id] = {
      status,
      lastAttempt: new Date(at).toISOString(),
      reason: reason ?? (status === 'available' ? 'responding' : 'no-response'),
      httpStatus: 200,
      latencyMs: 4242,
    };
    store.publish(configuration.listServices() as Service[], states);
  };
  const configure = (payload: object) =>
    app.inject({ method: 'PUT', url: '/api/public-status/admin', headers, payload });
  const share = (id: number, isPublic: boolean) =>
    app.inject({
      method: 'PUT',
      url: `/api/services/${id}/public`,
      headers,
      payload: { isPublic },
    });
  return { app, sqlite, headers, create, observe, configure, share, cookie };
}
const get = (app: Awaited<ReturnType<typeof setup>>['app']) =>
  app.inject({ method: 'GET', url: '/api/public/status' });

describe('public status', () => {
  it('adds 90 daily bars, incidents and maintenance for shared services only, without notes', async () => {
    const { app, sqlite, create, observe, configure, share } = await setup();
    const shown = await create('Jellyfin');
    const hidden = await create('Hidden-one');
    observe(shown, 'available');
    await share(shown, true);
    await configure({ enabled: true });
    const now = Date.now();
    const hour = Math.floor(now / 3_600_000) * 3_600_000;
    sqlite
      .prepare(
        'INSERT INTO service_uptime_rollup(service_id,hour,up,down,unknown) VALUES(?,?,?,?,0)',
      )
      .run(shown, hour - 2 * 86_400_000, 10, 2);
    sqlite
      .prepare(
        'INSERT INTO service_incidents(service_id,started_at,ended_at,reason,failed_checks) VALUES(?,?,?,?,?)',
      )
      .run(shown, now - 3_600_000, now - 1_800_000, 'no-response', 3);
    sqlite
      .prepare(
        'INSERT INTO service_incidents(service_id,started_at,ended_at,reason,failed_checks) VALUES(?,?,?,?,?)',
      )
      .run(hidden, now - 3_600_000, now - 1_800_000, 'no-response', 3);
    sqlite
      .prepare('INSERT INTO service_maintenance(service_id,starts_at,ends_at,note) VALUES(?,?,?,?)')
      .run(shown, now + 3_600_000, now + 7_200_000, 'secret-note-marker');
    sqlite
      .prepare('INSERT INTO service_maintenance(service_id,starts_at,ends_at,note) VALUES(?,?,?,?)')
      .run(hidden, now + 3_600_000, now + 7_200_000, 'x');
    const response = await get(app);
    const body = response.json<{
      services: { days: string[]; uptime90: number | null }[];
      incidents: { name: string; endedAt: string | null }[];
      maintenance: { name: string; active: boolean }[];
    }>();
    expect(body.services[0].days).toHaveLength(90);
    expect(body.services[0].days).toContain('down');
    expect(body.services[0].uptime90).toBeCloseTo(83.3, 1);
    expect(body.incidents).toEqual([expect.objectContaining({ name: 'Jellyfin' })]);
    expect(body.maintenance).toEqual([
      expect.objectContaining({ name: 'Jellyfin', active: false }),
    ]);
    for (const leak of ['secret-note-marker', 'Hidden-one', 'no-response'])
      expect(response.body).not.toContain(leak);
    await app.close();
  });

  it('shows a failure held while Homora is offline as unknown, never as an outage', async () => {
    const { app, create, observe, configure, share } = await setup();
    const id = await create('Jellyfin');
    observe(id, 'unknown', Date.now(), 'connectivity-lost');
    await share(id, true);
    await configure({ enabled: true });
    const response = await get(app);
    const body = response.json<{
      services: { status: string }[];
      incidents: unknown[];
    }>();
    expect(body.services[0]?.status).toBe('unknown');
    expect(body.incidents).toEqual([]);
    expect(response.body).not.toContain('connectivity-lost');
    expect(response.body).not.toContain('down');
    await app.close();
  });

  it('says monitoring is unavailable, and shows nothing as down or up, while the measurer fails', async () => {
    const { app, sqlite, create, observe, configure, share } = await setup();
    const id = await create('Jellyfin');
    observe(id, 'unavailable');
    await share(id, true);
    await configure({ enabled: true });
    const store = createObservationStore(sqlite);
    const now = Date.now();
    sqlite
      .prepare(
        'INSERT INTO service_uptime_rollup(service_id,hour,up,down,unknown) VALUES(?,?,?,?,0)',
      )
      .run(id, Math.floor(now / 3_600_000) * 3_600_000, 0, 5);
    const incident = { startedAt: now - 3_600_000 };
    const blind = createPublicStatus(sqlite, store, { current: () => incident as never });
    const body = blind.snapshot()!;
    expect(body.monitoring).toBe('unavailable');
    expect(body.services[0].status).toBe('unknown');
    for (const list of [body.services[0].bars, body.services[0].days])
      expect(list).not.toContain('down');
    // Short and without internals: no reason, address or counts.
    for (const leak of ['destination', 'no-response', SECRET_URL, 'failing'])
      expect(JSON.stringify(body)).not.toContain(leak);

    const healthy = createPublicStatus(sqlite, store, { current: () => null }).preview();
    expect(healthy.monitoring).toBe('ok');
    expect(healthy.services[0].status).toBe('down');
    await app.close();
  });

  it('is closed by default and hides that the feature exists', async () => {
    const { app, create, share } = await setup();
    const id = await create('Jellyfin');
    expect((await get(app)).statusCode).toBe(404);
    // Marked, but the page itself is still off.
    await share(id, true);
    const response = await get(app);
    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({ code: 'not-found' });
    await app.close();
  });

  it('is 404 when enabled but nothing is shared', async () => {
    const { app, create, configure } = await setup();
    await create('Private');
    await configure({ enabled: true });
    expect((await get(app)).statusCode).toBe(404);
    await app.close();
  });

  it('shows only opted-in services, with no sensitive field anywhere', async () => {
    const { app, create, observe, configure, share, headers } = await setup();
    const shown = await create('Jellyfin', 'Media');
    const hidden = await create('Vaultwarden-hidden', 'Secrets');
    observe(shown, 'available');
    observe(hidden, 'available');
    await share(shown, true);
    await configure({ enabled: true, title: 'My lab' });
    const response = await get(app);
    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('public, max-age=15');
    const body = response.json<{
      title: string;
      services: Record<string, unknown>[];
    }>();
    expect(body.title).toBe('My lab');
    expect(body.services).toHaveLength(1);
    expect(body.services[0]).toMatchObject({ name: 'Jellyfin', category: 'Media', status: 'up' });
    expect(Object.keys(body.services[0]).sort()).toEqual(
      ['bars', 'category', 'checkedAt', 'days', 'name', 'status', 'uptime', 'uptime90'].sort(),
    );
    const raw = response.body;
    for (const leak of [
      SECRET_URL,
      'secret-host',
      SECRET_DESCRIPTION,
      'Vaultwarden-hidden',
      'Secrets',
      '4242',
      'responding',
      'latency',
      '"id"',
    ])
      expect(raw).not.toContain(leak);
    // Private services never appear in the anonymous route nor in the authenticated list's public flag.
    const list = await app.inject({ method: 'GET', url: '/api/services', headers });
    expect(
      Object.fromEntries(
        list.json<{ id: number; isPublic: boolean }[]>().map((s) => [s.id, s.isPublic]),
      ),
    ).toEqual({ [shown]: true, [hidden]: false });
    await app.close();
  });

  it('shows an optional trimmed description, limits its length and audits the change', async () => {
    const { app, create, configure, share, headers } = await setup();
    await share(await create('Jellyfin'), true);
    expect((await configure({ enabled: true, description: `  Home services  ` })).statusCode).toBe(
      200,
    );
    expect((await get(app)).json<{ description: string }>().description).toBe('Home services');
    expect((await configure({ description: 'x'.repeat(161) })).statusCode).toBe(400);
    expect((await configure({ description: '' })).statusCode).toBe(200);
    expect((await get(app)).json<{ description: string }>().description).toBe('');
    const activity = await app.inject({ method: 'GET', url: '/api/activity', headers });
    const details = activity
      .json<{ events: { action: string; detail: string | null }[] }>()
      .events.filter((event) => event.action === 'public-status-update')
      .map((event) => event.detail);
    expect(details.filter((detail) => detail === 'description')).toHaveLength(2);
    await app.close();
  });

  it('reports coarse states and stale data as unknown', async () => {
    const { app, create, observe, configure, share } = await setup();
    const down = await create('Down');
    const stale = await create('Stale');
    observe(down, 'unavailable');
    observe(stale, 'available', Date.now() - 3_600_000);
    await share(down, true);
    await share(stale, true);
    await configure({ enabled: true });
    const states = Object.fromEntries(
      (await get(app))
        .json<{ services: { name: string; status: string }[] }>()
        .services.map((s) => [s.name, s.status]),
    );
    expect(states).toEqual({ Down: 'down', Stale: 'unknown' });
    await app.close();
  });

  it('answers 429 above the rate limit', async () => {
    const { app, create, configure, share } = await setup();
    await share(await create('A'), true);
    await configure({ enabled: true });
    const statuses: number[] = [];
    for (let i = 0; i < 62; i++) statuses.push((await get(app)).statusCode);
    expect(statuses.slice(0, 60).every((code) => code === 404 || code === 200)).toBe(true);
    expect(statuses.slice(60)).toEqual([429, 429]);
    await app.close();
  });

  it('does not open anything else under /api/public or other methods', async () => {
    const { app } = await setup();
    await Promise.all(
      ['/api/public/status/', '/api/public/other', '/api/public', '/api/public-status/admin'].map(
        async (url) => {
          expect((await app.inject({ method: 'GET', url })).statusCode).toBe(401);
        },
      ),
    );
    expect((await app.inject({ method: 'POST', url: '/api/public/status' })).statusCode).toBe(403);
    await app.close();
  });

  it('requires a session to change settings and audits each change', async () => {
    const { app, create, configure, share, headers } = await setup();
    const id = await create('A');
    const anonymous = { origin: 'http://localhost:5173' };
    expect(
      (
        await app.inject({
          method: 'PUT',
          url: '/api/public-status/admin',
          headers: anonymous,
          payload: { enabled: true },
        })
      ).statusCode,
    ).toBe(401);
    expect(
      (
        await app.inject({
          method: 'PUT',
          url: `/api/services/${id}/public`,
          headers: anonymous,
          payload: { isPublic: true },
        })
      ).statusCode,
    ).toBe(401);
    expect((await configure({ enabled: 'yes' })).statusCode).toBe(400);
    await configure({ enabled: true });
    await share(id, true);
    // No change, no new event.
    await share(id, true);
    await configure({ enabled: false });
    const activity = await app.inject({ method: 'GET', url: '/api/activity', headers });
    const actions = activity
      .json<{ events: { action: string; detail: string | null }[] }>()
      .events.map((event) => `${event.action}:${event.detail}`);
    expect(actions.filter((a) => a.startsWith('public-status-update'))).toEqual([
      'public-status-update:disabled',
      'public-status-update:enabled',
    ]);
    expect(actions.filter((a) => a.startsWith('service-public'))).toEqual([
      `service-public:${id}:public`,
    ]);
    await app.close();
  });

  it('shows hourly bars and uptime from history', async () => {
    const { app, create, observe, configure, share } = await setup();
    const id = await create('A');
    const now = Date.now();
    observe(id, 'available', now - 2 * 3_600_000);
    observe(id, 'unavailable', now - 3_600_000);
    observe(id, 'available', now - 1000);
    await share(id, true);
    await configure({ enabled: true });
    const [service] = (await get(app)).json<{ services: { bars: string[]; uptime: number }[] }>()
      .services;
    expect(service.bars).toHaveLength(24);
    expect(service.bars.filter((bar) => bar === 'down')).toHaveLength(1);
    expect(service.bars.filter((bar) => bar === 'up').length).toBeGreaterThanOrEqual(2);
    expect(service.uptime).toBeCloseTo(66.7, 1);
    await app.close();
  });
});

it('serves private-safe badges only for public monitors and keeps neighbouring paths authenticated', async () => {
  const { app, create, share, configure, observe, headers } = await setup();
  try {
    const id = await create('Media & <TV>');
    await share(id, true);
    const admin = await app.inject({ method: 'GET', url: '/api/public-status/admin', headers });
    const slug = admin.json<{ badges: { slug: string }[] }>().badges[0].slug;
    expect(slug).toMatch(/^[0-9a-f]{32}$/);
    const url = `/api/public/badge/${slug}.svg`;
    const missing = await app.inject({
      method: 'GET',
      url: `/api/public/badge/${'0'.repeat(32)}.svg`,
    });
    expect((await app.inject({ method: 'GET', url })).body).toBe(missing.body);
    await configure({ enabled: true });
    observe(id, 'available');
    const badge = await app.inject({ method: 'GET', url });
    expect(badge.statusCode).toBe(200);
    expect(badge.headers['content-type']).toContain('image/svg+xml');
    expect(badge.headers['x-content-type-options']).toBe('nosniff');
    expect(badge.headers['cache-control']).toBe('public, max-age=15');
    expect(badge.body).toContain('Media &amp; &lt;TV&gt;');
    expect(badge.body).toContain('up');
    expect(badge.body).not.toContain(SECRET_URL);
    for (const path of [
      `${url}/extra`,
      `/api/public/badge/${slug}`,
      `/api/public/badge/${slug}.svg/extra`,
      '/api/public/badge',
    ]) {
      expect((await app.inject({ method: 'GET', url: path })).statusCode).toBe(401);
    }
    await share(id, false);
    expect((await app.inject({ method: 'GET', url })).body).toBe(missing.body);
  } finally {
    await app.close();
  }
});

it('rate limits anonymous badge requests', async () => {
  const { app } = await setup();
  try {
    const url = `/api/public/badge/${'0'.repeat(32)}.svg`;
    for (let i = 0; i < 60; i++)
      expect((await app.inject({ method: 'GET', url })).statusCode).toBe(404);
    expect((await app.inject({ method: 'GET', url })).statusCode).toBe(429);
  } finally {
    await app.close();
  }
});
