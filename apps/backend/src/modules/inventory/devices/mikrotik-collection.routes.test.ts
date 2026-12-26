/**
 * MikroTik end to end inside the app: the connection, its summary, consent, Wi-Fi clients and
 * counter samples, against a synthetic RouterOS REST service over real HTTPS.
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
import { makeRouterCertificate } from '../../../test-support/synthetic-ubus.js';
import { startSyntheticMikroTik } from '../../../test-support/synthetic-mikrotik.js';
import { createIntegrationConnections } from '../../integrations/index.js';

const HIDDEN =
  /SYNTHETIC|00:00:5[eE]:00:53|192\.0\.2|synthetic-handset|synthetic-desktop|synthetic-user|from-the-radio/;

let certificate: { key: string; cert: string };
beforeAll(() => {
  certificate = makeRouterCertificate();
});
afterAll(() => vi.restoreAllMocks());

async function open(cert = certificate) {
  const router = await startSyntheticMikroTik(cert);
  vi.spyOn(networkPolicy, 'authorizeDestination').mockImplementation(router.pinned);
  const dir = mkdtempSync(join(tmpdir(), 'homora-mikrotik-'));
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
    type: 'mikrotik',
    name: 'Synthetic router',
    url: router.url,
    username: 'homora',
    secret: 'password-SYNTHETIC',
    ca: cert.cert,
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
  const paths = () => router.state.requests.map((item) => item.path);
  return {
    router,
    database,
    vault,
    app,
    headers,
    send,
    id,
    source,
    collect,
    close,
    paths,
    log: () => logged.join(''),
  };
}

let lab: Awaited<ReturnType<typeof open>>;
beforeEach(async () => {
  lab = await open();
});
afterEach(async () => {
  await lab.close();
});

it('reads the summary with no client data and no consent', async () => {
  const listed = await lab.source();
  expect(listed).toMatchObject({ collects: true, individual: false, collection: null });
  const reading = await lab.send<ResponseOf<typeof integrations.data>>(
    'GET',
    `/api/connections/${lab.id}/data`,
  );
  expect(reading.data).toMatchObject({
    version: '7.26',
    uptimeSeconds: 93_600,
    interfaces: [
      { name: 'ether1', rxBytes: 1_000_000, txBytes: 500_000 },
      { name: 'bridge', rxBytes: 0, txBytes: 0 },
      { name: 'lo', rxBytes: 0, txBytes: 0 },
    ],
    notRead: [],
  });
  expect(
    lab.paths().some((path) => path.includes('registration-table') || path.includes('dhcp-server')),
  ).toBe(false);
  expect(lab.router.state.requests.every((item) => item.method === 'GET' && item.authorized)).toBe(
    true,
  );
  expect(JSON.stringify(reading)).not.toMatch(HIDDEN);
  expect(lab.log()).not.toMatch(HIDDEN);
});

it('collects only after consent, lists the station and does not store a lease on its own', async () => {
  lab.router.state.wireless = 'absent';
  const found = await lab.collect();
  expect(found.collection).toMatchObject({
    failure: null,
    reading: {
      connected: null,
      wired: null,
      wireless: 1,
      gaps: [],
      accessPoints: [{ name: 'wifi1', clients: { '5': 1 } }],
    },
  });
  expect(found.clients).toEqual([
    expect.objectContaining({
      hostname: 'synthetic-handset',
      mac: '00:00:5e:00:53:10',
      address: '192.0.2.40',
      band: '5',
      signalDbm: -47,
    }),
  ]);
  expect(lab.paths().some((path) => path.includes('wifi/registration-table'))).toBe(true);
  expect(lab.paths().some((path) => path.includes('wireless/registration-table'))).toBe(true);
  const rows = getSqliteHandle(lab.database.db)
    .prepare(
      'SELECT hostname, mac, presence, link_type FROM inventory_device_sightings ORDER BY hostname',
    )
    .all();
  expect(rows).toEqual([
    { hostname: 'synthetic-handset', mac: '00:00:5e:00:53:10', presence: 1, link_type: 'wifi' },
  ]);
});

it('keeps the batch when a station reports -128 dBm', async () => {
  lab.router.state.wireless = 'absent';
  lab.router.state.wifiClients[0]!.signal = '-128';
  lab.router.state.wifiClients.push({
    ...lab.router.state.wifiClients[0]!,
    'mac-address': '00:00:5E:00:53:12',
    signal: '-127',
  });
  const found = await lab.collect();
  expect(found.collection?.failure).toBeNull();
  expect(found.clients).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ mac: '00:00:5e:00:53:10', signalDbm: null }),
      expect.objectContaining({ mac: '00:00:5e:00:53:12', signalDbm: -127 }),
    ]),
  );
});

it('ranks the station by what the access point sent it, only with consent', async () => {
  lab.router.state.wireless = 'absent';
  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() });
  try {
    await lab.collect();
    vi.setSystemTime(Date.now() + 60_000);
    Object.assign(lab.router.state.wifiClients[0]!, {
      uptime: '1h1m',
      bytes: 'tx:580000,rx:25000',
    });
    await lab.send('PUT', `/api/inventory/network-sources/${lab.id}`, { individual: true });
    const found = await vi.waitFor(async () => {
      const source = (
        await lab.send<ResponseOf<typeof networkConsumerRoutes.list>>(
          'GET',
          '/api/inventory/network-consumers?period=1h',
        )
      ).sources.find((item) => item.connectionId === lab.id)!;
      expect(source.state).toBe('measured');
      return source;
    });
    expect(found).toMatchObject({
      items: [{ hostname: 'synthetic-handset', downloadBytes: 500_000, uploadBytes: 5_000 }],
    });
    for (const url of ['/api/config/export', '/api/inventory/transfer']) {
      const file = await lab.app.inject({ method: 'GET', url, headers: lab.headers });
      expect(file.statusCode, url).toBe(200);
      expect(file.body, url).not.toMatch(HIDDEN);
    }
  } finally {
    vi.useRealTimers();
  }
});

it('rejects a wrong password and a missing policy as different failures', async () => {
  const connections = createIntegrationConnections(lab.database.db, lab.vault);
  lab.router.state.password = 'other-password';
  await expect(connections.networkClients(lab.id)).rejects.toMatchObject({
    networkFailure: 'auth',
    message: 'MikroTik rejected the login.',
  });
});

it('reports a missing policy as a refusal', async () => {
  lab.router.state.denied = true;
  const connections = createIntegrationConnections(lab.database.db, lab.vault);
  await expect(connections.networkClients(lab.id)).rejects.toMatchObject({
    networkFailure: 'refused',
    message: 'MikroTik refused the read. The group needs the read, api and rest-api policies.',
  });
});

it('reports neither radio menu as unsupported and does not read leases', async () => {
  lab.router.state.wifi = 'absent';
  lab.router.state.wireless = 'absent';
  const connections = createIntegrationConnections(lab.database.db, lab.vault);
  await expect(connections.networkClients(lab.id)).rejects.toMatchObject({
    networkFailure: 'unsupported',
  });
  expect(lab.paths().some((path) => path.includes('dhcp-server'))).toBe(false);
  expect(await lab.source()).toMatchObject({ collection: null });
});

it('uses the wireless table when wifi is absent, and does not call wifi again', async () => {
  lab.router.state.wifi = 'absent';
  const found = await lab.collect();
  expect(found.collection).toMatchObject({
    failure: null,
    reading: { wired: null, wireless: 1, gaps: [] },
  });
  expect(found.clients).toEqual([
    expect.objectContaining({ mac: '00:00:5e:00:53:20', signalDbm: -52, band: null }),
  ]);
  const rows = getSqliteHandle(lab.database.db)
    .prepare(
      'SELECT mac, presence, link_type, signal_dbm, band FROM inventory_device_sightings ORDER BY mac',
    )
    .all();
  expect(rows).toEqual([
    { mac: '00:00:5e:00:53:20', presence: 1, link_type: 'wifi', signal_dbm: -52, band: null },
  ]);
  const wifiCalls = lab.paths().filter((path) => path.includes('wifi/registration-table'));
  const wirelessCalls = lab.paths().filter((path) => path.includes('wireless/registration-table'));
  expect(wifiCalls).toHaveLength(1);
  expect(wirelessCalls).toHaveLength(1);
});

it('lists wireless stations when the wifi table is empty', async () => {
  lab.router.state.wifiClients = [];
  const found = await lab.collect();
  expect(found.collection).toMatchObject({
    failure: null,
    reading: { wired: null, wireless: 1, gaps: [] },
  });
  expect(found.clients).toEqual([
    expect.objectContaining({ mac: '00:00:5e:00:53:20', signalDbm: -52, band: null }),
  ]);
  const wifiCalls = lab.paths().filter((path) => path.includes('wifi/registration-table'));
  const wirelessCalls = lab.paths().filter((path) => path.includes('wireless/registration-table'));
  expect(wifiCalls).toHaveLength(1);
  expect(wirelessCalls).toHaveLength(1);
});

it('refuses an unknown CA and a certificate name that is not the one connected to', async () => {
  const { id } = await lab.send<{ id: number }>('POST', '/api/connections', {
    type: 'mikrotik',
    name: 'No CA',
    url: lab.router.url,
    username: 'homora',
    secret: 'password-SYNTHETIC',
    allowPrivate: true,
  });
  const before = lab.router.state.requests.length;
  const connections = createIntegrationConnections(lab.database.db, lab.vault);
  await expect(connections.networkClients(id)).rejects.toMatchObject({
    networkFailure: 'certificate',
    certificate: 'unknown-ca',
  });
  expect(lab.router.state.requests).toHaveLength(before);

  const other = makeRouterCertificate('other.example.test');
  const router = await startSyntheticMikroTik(other);
  vi.spyOn(networkPolicy, 'authorizeDestination').mockImplementation(router.pinned);
  try {
    const named = await lab.send<{ id: number }>('POST', '/api/connections', {
      type: 'mikrotik',
      name: 'Other name',
      url: router.url,
      username: 'homora',
      secret: 'password-SYNTHETIC',
      ca: other.cert,
      allowPrivate: true,
    });
    await expect(connections.networkClients(named.id)).rejects.toMatchObject({
      networkFailure: 'certificate',
      certificate: 'name-mismatch',
    });
    expect(router.state.requests).toEqual([]);
  } finally {
    await router.close();
  }
});

it('fails closed when the answer is larger than Homora accepts', async () => {
  lab.router.state.huge = true;
  const connections = createIntegrationConnections(lab.database.db, lab.vault);
  await expect(connections.networkClients(lab.id)).rejects.toMatchObject({
    kind: 'oversized',
    networkFailure: 'unavailable',
    message: 'The MikroTik answer was larger than Homora accepts.',
  });
});

it('compares counter samples, and drops a restart, a reset and a replaced interface', async () => {
  let now = 1_000_000;
  const connections = createIntegrationConnections(lab.database.db, lab.vault, () => now);
  const first = (await connections.networkCounters(lab.id))!;
  now += 60_000;
  lab.router.state.uptime = '1d2h1m';
  lab.router.state.interfaces[0]!['rx-byte'] = '1060000';
  const second = (await connections.networkCounters(lab.id))!;
  expect(compareNetworkCounters(first, second, 120_000)).toEqual([
    {
      device: '*1',
      names: ['ether1'],
      status: 'ok',
      rxBytes: 60_000,
      txBytes: 0,
      windowMs: 60_000,
    },
    { device: '*2', names: ['bridge'], status: 'ok', rxBytes: 0, txBytes: 0, windowMs: 60_000 },
    { device: '*3', names: ['lo'], status: 'ok', rxBytes: 0, txBytes: 0, windowMs: 60_000 },
  ]);

  lab.router.state.uptime = '40s';
  now += 60_000;
  const restarted = (await connections.networkCounters(lab.id))!;
  expect(compareNetworkCounters(second, restarted, 120_000).map(({ status }) => status)).toEqual([
    'restarted',
    'restarted',
    'restarted',
  ]);

  lab.router.state.uptime = '1d2h';
  lab.router.state.interfaces[0]!['rx-byte'] = '1000000';
  const again = (await connections.networkCounters(lab.id))!;
  now += 60_000;
  lab.router.state.uptime = '1d2h1m';
  lab.router.state.interfaces[0]!['rx-byte'] = '100';
  const reset = (await connections.networkCounters(lab.id))!;
  expect(compareNetworkCounters(again, reset, 120_000)[0]).toEqual({
    device: '*1',
    names: ['ether1'],
    status: 'reset',
  });

  lab.router.state.interfaces[0]!['.id'] = '*9';
  lab.router.state.interfaces[0]!['rx-byte'] = '2000000';
  now += 60_000;
  lab.router.state.uptime = '1d2h2m';
  const replaced = (await connections.networkCounters(lab.id))!;
  expect(compareNetworkCounters(reset, replaced, 120_000)[0]).toEqual({
    device: '*9',
    names: ['ether1'],
    status: 'device-changed',
  });
});
