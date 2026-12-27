/**
 * OpenWrt end to end inside the app: the connection, its summary, consent, the Wi-Fi view, two
 * counter samples and removed access, against a synthetic router over real HTTPS.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type {
  ResponseOf,
  integrations,
  networkConsumerRoutes,
  networkWifiRoutes,
} from '@homora/contracts';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { compareNetworkCounters } from '@homora/integrations/backend';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import * as networkPolicy from '@homora/checks';
import { createApp } from '../../../app.js';
import { createLogger } from '../../../core/logger.js';
import { createVault } from '../../../core/vault.js';
import { createTestSession } from '../../../test-support/test-auth.js';
import {
  makeRouterCertificate,
  startSyntheticRouter,
} from '../../../test-support/synthetic-ubus.js';
import { createIntegrationConnections } from '../../integrations/index.js';

// Synthetic values only: nothing here identifies a real router, network or client.
let certificate: { key: string; cert: string };
beforeAll(() => {
  certificate = makeRouterCertificate();
});
afterAll(() => vi.restoreAllMocks());

async function open() {
  const router = await startSyntheticRouter(certificate);
  vi.spyOn(networkPolicy, 'authorizeDestination').mockImplementation(router.pinned);
  const dir = mkdtempSync(join(tmpdir(), 'homora-openwrt-'));
  const path = join(dir, 'db.sqlite');
  const database = createDatabase(path);
  const vault = createVault(path);
  const { auth, cookie } = createTestSession();
  const logged: string[] = [];
  const logger = createLogger({
    level: 'debug',
    stream: { write: (line) => void logged.push(line) },
  });
  const app = createApp(database.db, 5173, auth, vault, undefined, undefined, { logger });
  const headers = { origin: 'http://localhost:5173', cookie };
  const send = async <T>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, body?: object) => {
    const response = await app.inject({ method, url, headers, payload: body });
    if (response.statusCode >= 300)
      throw new Error(`${method} ${url} answered ${response.statusCode} ${response.body}`);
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
      await send<ResponseOf<typeof networkWifiRoutes.list>>('GET', '/api/inventory/network-wifi')
    ).sources.find((item) => item.connectionId === id)!;
  const collect = async () => {
    await send('PUT', `/api/inventory/network-sources/${id}`, { individual: true });
    return vi.waitFor(async () => {
      const found = await source();
      expect(found.collection).not.toBeNull();
      return found;
    });
  };
  const close = async () => {
    await app.close();
    database.close();
    rmSync(dir, { recursive: true, force: true });
    await router.close();
  };
  const log = () => logged.join('');
  return { router, database, vault, app, headers, send, id, source, collect, close, log };
}

let lab: Awaited<ReturnType<typeof open>>;
beforeEach(async () => {
  lab = await open();
});
afterEach(async () => {
  await lab.close();
});

const called = () => lab.router.state.exchanges.map(({ body }) => String(body.params[2]));

it('reads the summary with no client data and no consent', async () => {
  const listed = await lab.source();
  expect(listed).toMatchObject({ collects: true, individual: false, collection: null });
  const reading = await lab.send<ResponseOf<typeof integrations.data>>(
    'GET',
    `/api/connections/${lab.id}/data`,
  );
  expect(reading.data).toMatchObject({
    version: '25.12.7',
    interfaces: [{ name: 'wan', device: 'eth1', rxBytes: 1_000_000, txBytes: 500_000 }],
    wirelessInterfaces: 1,
    notRead: [],
    routerPorts: {
      status: 'ok',
      ports: [{ name: 'eth1', role: null, state: 'link', speedMbps: null }],
    },
  });
  expect(called()).not.toContain('assoclist');
  expect(called()).not.toContain('getDHCPLeases');
  expect(JSON.stringify(reading)).not.toMatch(/00:00:5e|192\.0\.2|synthetic-phone|SYNTHETIC/i);
});

it('keeps the factory Wi-Fi that the port read also returns out of the summary and the log', async () => {
  const reading = await lab.send<ResponseOf<typeof integrations.data>>(
    'GET',
    `/api/connections/${lab.id}/data`,
  );
  expect(called()).toContain('getBoardJSON');
  expect(reading.data).toMatchObject({ routerPorts: { status: 'ok' } });
  expect(JSON.stringify(reading)).not.toMatch(/SYNTHETIC-factory/);
  // The log was on and heard the request, so what it lacks is meaningful.
  expect(lab.log()).toContain('/api/connections/');
  expect(lab.log()).not.toMatch(/SYNTHETIC-factory/);
});

it('keeps the summary for an access list written before ports, and says why there are none', async () => {
  lab.router.state.allowed.delete('luci-rpc getBoardJSON');
  const reading = await lab.send<ResponseOf<typeof integrations.data>>(
    'GET',
    `/api/connections/${lab.id}/data`,
  );
  expect(reading.data).toMatchObject({
    version: '25.12.7',
    wirelessInterfaces: 1,
    notRead: [],
    routerPorts: { status: 'denied' },
  });
});

it('collects only after consent, lists stations and keeps wired presence unknown', async () => {
  const found = await lab.collect();
  expect(found.collection).toMatchObject({
    failure: null,
    reading: {
      connected: null,
      wired: null,
      wireless: 1,
      gaps: [],
      accessPoints: [{ name: 'Synthetic net (phy0-ap0)', clients: { '5': 1 } }],
    },
  });
  expect(found.clients).toEqual([
    expect.objectContaining({
      hostname: 'synthetic-phone',
      mac: '00:00:5e:00:53:01',
      address: '192.0.2.21',
      band: '5',
      signalDbm: -55,
    }),
  ]);
  // The lease with no station is kept as listed, never as connected.
  const rows = getSqliteHandle(lab.database.db)
    .prepare(
      'SELECT hostname, presence, link_type FROM inventory_device_sightings ORDER BY hostname',
    )
    .all();
  expect(rows).toEqual([
    { hostname: 'synthetic-desktop', presence: 0, link_type: 'unknown' },
    { hostname: 'synthetic-phone', presence: 1, link_type: 'wifi' },
  ]);

  await lab.send('PUT', `/api/inventory/network-sources/${lab.id}`, {
    individual: false,
    erase: true,
  });
  expect(await lab.source()).toMatchObject({ individual: false, collection: null, records: 0 });
});

const consumersOf = async (on: Awaited<ReturnType<typeof open>>) =>
  (
    await on.send<ResponseOf<typeof networkConsumerRoutes.list>>(
      'GET',
      '/api/inventory/network-consumers?period=1h',
    )
  ).sources.find((item) => item.connectionId === on.id)!;

it('ranks stations by what moved between two readings, only with consent', async () => {
  expect(await consumersOf(lab)).toMatchObject({ state: 'off', items: [] });
  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() });
  try {
    await lab.collect();
    expect(await consumersOf(lab)).toMatchObject({ state: 'waiting', items: [] });
    vi.setSystemTime(Date.now() + 60_000);
    Object.assign(lab.router.state.data.stations[0]!, {
      connected_time: 3661,
      rx: { bytes: 25_000 },
      tx: { bytes: 580_000 },
    });
    await lab.send('PUT', `/api/inventory/network-sources/${lab.id}`, { individual: true });
    const found = await vi.waitFor(async () => {
      const source = await consumersOf(lab);
      expect(source.state).toBe('measured');
      return source;
    });
    expect(found).toMatchObject({
      clients: 1,
      items: [{ hostname: 'synthetic-phone', downloadBytes: 500_000, uploadBytes: 5000 }],
    });
    // Neither portable file carries usage history or anything the source saw.
    await lab.send('PUT', `/api/network-traffic/sources/${lab.id}`, { recording: true });
    for (const url of ['/api/config/export', '/api/inventory/transfer']) {
      const file = await lab.app.inject({ method: 'GET', url, headers: lab.headers });
      expect(file.statusCode, url).toBe(200);
      expect(file.body, url).not.toMatch(/500000|downloadBytes|rxBytes|traffic|00:00:5e/i);
    }
  } finally {
    vi.useRealTimers();
  }
});

it('keeps the old reading and says the login was rejected after the password changes', async () => {
  await lab.collect();
  lab.router.state.users.set('homora', 'changed');
  // Restarting rpcd on the router ends the sessions at once.
  lab.router.reboot();
  const connections = createIntegrationConnections(lab.database.db, lab.vault);
  await expect(connections.networkClients(lab.id)).rejects.toMatchObject({
    networkFailure: 'auth',
    message: 'OpenWrt rejected the login.',
  });
});

it('gives two counter samples that compare, and shows a restart between samples', async () => {
  let now = 1_000_000;
  const connections = createIntegrationConnections(lab.database.db, lab.vault, () => now);
  const first = (await connections.networkCounters(lab.id))!;
  now += 60_000;
  Object.assign(lab.router.state.data, { uptime: 90_060, rx: 1_060_000 });
  const second = (await connections.networkCounters(lab.id))!;
  expect(compareNetworkCounters(first, second, 120_000)).toEqual([
    {
      names: ['wan'],
      device: 'eth1',
      status: 'ok',
      rxBytes: 60_000,
      txBytes: 0,
      windowMs: 60_000,
    },
  ]);
  lab.router.reboot();
  now += 60_000;
  const third = (await connections.networkCounters(lab.id))!;
  expect(compareNetworkCounters(second, third, 120_000)).toMatchObject([{ status: 'restarted' }]);
});

it('drops consent, readings and the session when the connection changes or goes', async () => {
  await lab.collect();
  await lab.send('PUT', `/api/connections/${lab.id}`, { name: 'Renamed router' });
  expect(await lab.source()).toMatchObject({ individual: false, collection: null });
  const before = lab.router.state.logins;
  await lab.send('GET', `/api/connections/${lab.id}/data`);
  expect(lab.router.state.logins).toBe(before + 1);
  await lab.send('DELETE', `/api/connections/${lab.id}`);
  const rows = getSqliteHandle(lab.database.db)
    .prepare('SELECT count(*) AS n FROM inventory_device_sightings')
    .get();
  expect(rows).toEqual({ n: 0 });
});
