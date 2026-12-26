/**
 * Traffic recording end to end inside the app, against a synthetic OpenWrt router over real HTTPS:
 * the choice to record, two samples, a restart, a removed login, stopping and erasing.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ResponseOf, networkTrafficRoutes } from '@homora/contracts';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import * as networkPolicy from '@homora/checks';
import { createApp } from '../../app.js';
import { createVault } from '../../core/vault.js';
import { createTestSession } from '../../test-support/test-auth.js';
import { makeRouterCertificate, startSyntheticRouter } from '../../test-support/synthetic-ubus.js';

// Synthetic values only: nothing here identifies a real router, network or client.
let certificate: { key: string; cert: string };
beforeAll(() => {
  certificate = makeRouterCertificate();
});
afterAll(() => vi.restoreAllMocks());

async function open() {
  const router = await startSyntheticRouter(certificate);
  vi.spyOn(networkPolicy, 'authorizeDestination').mockImplementation(router.pinned);
  const dir = mkdtempSync(join(tmpdir(), 'homora-traffic-'));
  const path = join(dir, 'db.sqlite');
  const database = createDatabase(path);
  const { auth, cookie } = createTestSession();
  const app = createApp(database.db, 5173, auth, createVault(path));
  const headers = { origin: 'http://localhost:5173', cookie };
  const inject = (method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, body?: object) =>
    app.inject({ method, url, headers, payload: body });
  const send = async <T>(...args: Parameters<typeof inject>) => {
    const response = await inject(...args);
    if (response.statusCode >= 300)
      throw new Error(`${args[1]} answered ${response.statusCode} ${response.body}`);
    return (response.body ? response.json() : null) as T;
  };
  const { id } = await send<{ id: number }>('POST', '/api/connections', {
    type: 'openwrt',
    name: 'Synthetic router',
    url: router.url,
    username: 'homora',
    secret: 'password-SYNTHETIC',
    ca: certificate.cert,
    allowPrivate: true,
  });
  const source = async () =>
    (
      await send<ResponseOf<typeof networkTrafficRoutes.sources>>(
        'GET',
        '/api/network-traffic/sources',
      )
    ).sources.find((item) => item.connectionId === id)!;
  const history = () =>
    send<ResponseOf<typeof networkTrafficRoutes.history>>(
      'GET',
      `/api/network-traffic?connectionId=${id}&device=eth1&period=1h`,
    );
  const set = (recording: boolean, erase = false) =>
    send('PUT', `/api/network-traffic/sources/${id}`, { recording, erase });
  /** Asking to record again reads at once; waits for that attempt. */
  const sample = async () => {
    const since = (await source()).attemptedAt ?? 0;
    await set(true);
    return vi.waitFor(async () => {
      const found = await source();
      expect(found.attemptedAt).toBeGreaterThan(since);
      return found;
    });
  };
  const minuteLater = (more: Partial<typeof router.state.data> = {}) => {
    vi.setSystemTime(Date.now() + 60_000);
    Object.assign(router.state.data, { uptime: router.state.data.uptime + 60 }, more);
  };
  const close = async () => {
    await app.close();
    database.close();
    rmSync(dir, { recursive: true, force: true });
    await router.close();
  };
  return {
    app,
    router,
    database,
    send,
    inject,
    id,
    source,
    history,
    set,
    sample,
    minuteLater,
    close,
  };
}

let lab: Awaited<ReturnType<typeof open>>;
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: Math.floor(Date.now() / 60_000) * 60_000 });
  lab = await open();
});
afterEach(async () => {
  await lab.close();
  vi.useRealTimers();
});

it('asks the router nothing until recording is turned on', async () => {
  expect(await lab.source()).toMatchObject({
    collects: true,
    recording: false,
    devices: [],
    attemptedAt: null,
  });
  expect(lab.router.state.exchanges).toEqual([]);
});

it('records what moved between samples and nothing across a restart or a removed login', async () => {
  expect(await lab.sample()).toMatchObject({
    recording: true,
    failure: null,
    devices: [{ device: 'eth1', names: ['wan'], skipped: null }],
  });
  expect((await lab.history()).rxBytes).toBeNull();
  lab.minuteLater({ rx: 1_600_000 });
  await lab.sample();
  const measured = await lab.history();
  expect(measured).toMatchObject({ rxBytes: 600_000, txBytes: 0 });
  // Waiting for the collector moves the faked clock a little.
  expect(measured.coveredMs).toBeGreaterThanOrEqual(60_000);
  expect(measured.coveredMs).toBeLessThan(62_000);

  lab.router.reboot();
  lab.minuteLater();
  expect((await lab.sample()).devices[0]!.skipped).toBe('restarted');
  expect((await lab.history()).rxBytes).toBe(600_000);

  lab.router.state.users.set('homora', 'changed');
  lab.router.state.sessions.clear();
  vi.setSystemTime(Date.now() + 6 * 60_000);
  expect(await lab.sample()).toMatchObject({ failure: 'auth', recording: true });
  expect((await lab.history()).rxBytes).toBe(600_000);
  // Nothing about clients is read or answered by any of it.
  const called = lab.router.state.exchanges.map(({ body }) => String(body.params[2]));
  expect(called).not.toContain('assoclist');
  expect(called).not.toContain('getDHCPLeases');
  expect(JSON.stringify([await lab.source(), await lab.history()])).not.toMatch(
    /00:00:5e|192\.0\.2|password-SYNTHETIC|example\.test/i,
  );
});

it('stops, erases and follows the connection', async () => {
  await lab.sample();
  lab.minuteLater({ rx: 1_600_000 });
  await lab.sample();

  // Renaming the connection keeps the history and compares nothing across the change.
  await lab.send('PUT', `/api/connections/${lab.id}`, { name: 'Renamed router' });
  lab.minuteLater({ rx: 9_000_000 });
  await lab.sample();
  expect((await lab.history()).rxBytes).toBe(600_000);

  await lab.set(false);
  const asked = lab.router.state.exchanges.length;
  expect(await lab.source()).toMatchObject({ recording: false, devices: [{ device: 'eth1' }] });
  expect(lab.router.state.exchanges).toHaveLength(asked);
  expect((await lab.history()).rxBytes).toBe(600_000);

  await lab.set(false, true);
  expect((await lab.history()).rxBytes).toBeNull();
  expect((await lab.source()).devices).toEqual([]);

  await lab.send('DELETE', `/api/connections/${lab.id}`);
  const left = getSqliteHandle(lab.database.db)
    .prepare('SELECT count(*) AS n FROM network_traffic_sources')
    .get();
  expect(left).toEqual({ n: 0 });
});

it('refuses what cannot be recorded and what does not exist', async () => {
  const other = await lab.send<{ id: number }>('POST', '/api/connections', {
    type: 'speedtest-tracker',
    name: 'Synthetic speed',
    url: 'https://speed.example.test',
    secret: 'token-SYNTHETIC',
    allowPrivate: true,
  });
  const put = (target: number) =>
    lab.inject('PUT', `/api/network-traffic/sources/${target}`, { recording: true });
  expect((await put(other.id)).statusCode).toBe(400);
  expect((await put(999)).statusCode).toBe(404);
  const bad = await lab.inject(
    'GET',
    `/api/network-traffic?connectionId=${lab.id}&device=eth1&period=1y`,
  );
  expect(bad.statusCode).toBe(400);
  for (const [method, url] of [
    ['GET', '/api/network-traffic/sources'],
    ['GET', `/api/network-traffic?connectionId=${lab.id}&device=eth1&period=1h`],
    ['PUT', `/api/network-traffic/sources/${lab.id}`],
  ] as const) {
    const anonymous = await lab.app.inject({
      method,
      url,
      headers: { origin: 'http://localhost:5173' },
      ...(method === 'PUT' ? { payload: { recording: true } } : {}),
    });
    expect(anonymous.statusCode).toBe(401);
  }
});
