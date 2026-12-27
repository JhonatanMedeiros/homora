/**
 * UniFi inside the app: summary, consent, the Wi-Fi view and a refused traffic recording, against
 * a synthetic console over real HTTPS. No interface counters and no per-client bytes.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type {
  ResponseOf,
  integrations,
  networkConsumerRoutes,
  networkTrafficRoutes,
  networkWifiRoutes,
} from '@homora/contracts';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import * as networkPolicy from '@homora/checks';
import { createApp } from '../../../app.js';
import { createLogger } from '../../../core/logger.js';
import { createVault } from '../../../core/vault.js';
import { createTestSession } from '../../../test-support/test-auth.js';
import {
  UNIFI_KEY,
  UNIFI_SITE,
  makeUnifiCertificate,
  startSyntheticUnifi,
  type UnifiInternalMode,
} from '../../../test-support/synthetic-unifi.js';

let certificate: { key: string; cert: string };
beforeAll(() => {
  certificate = makeUnifiCertificate();
});
afterAll(() => vi.restoreAllMocks());

async function open(
  secret = UNIFI_KEY,
  options: { internalRead?: boolean; sta?: UnifiInternalMode; device?: UnifiInternalMode } = {},
) {
  const console = await startSyntheticUnifi(certificate, {
    sta: options.sta,
    device: options.device,
  });
  vi.spyOn(networkPolicy, 'authorizeDestination').mockImplementation(console.pinned);
  const dir = mkdtempSync(join(tmpdir(), 'homora-unifi-'));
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
    type: 'unifi',
    name: 'Synthetic console',
    url: console.url,
    siteId: UNIFI_SITE,
    secret,
    ca: certificate.cert,
    allowPrivate: true,
    ...(options.internalRead ? { internalRead: true } : {}),
  });
  const source = async () =>
    (
      await send<ResponseOf<typeof networkWifiRoutes.list>>('GET', '/api/inventory/network-wifi')
    ).sources.find((item) => item.connectionId === id)!;
  let closed = false;
  const close = async () => {
    if (closed) return;
    closed = true;
    await app.close();
    database.close();
    rmSync(dir, { recursive: true, force: true });
    await console.close();
  };
  return { console, database, app, headers, send, id, source, close, log: () => logged.join('') };
}

let lab: Awaited<ReturnType<typeof open>>;
beforeEach(async () => {
  lab = await open();
});
afterEach(async () => {
  await lab?.close();
});

it('reads device state and a client total without client identity', async () => {
  const listed = await lab.source();
  expect(listed).toMatchObject({ collects: true, individual: false, collection: null });
  const reading = await lab.send<ResponseOf<typeof integrations.data>>(
    'GET',
    `/api/connections/${lab.id}/data`,
  );
  expect(reading.data).toMatchObject({
    applicationVersion: '11.1.65',
    clients: { total: 4 },
    devices: {
      total: 3,
      online: 2,
      offline: 1,
      accessPoint: { total: 2, online: 2 },
      switching: { total: 1, online: 0 },
      gateway: { total: 1, online: 1 },
    },
    unavailable: {},
  });
  expect(JSON.stringify(reading)).not.toMatch(/00:00:5e|192\.0\.2|Synthetic phone|SYNTHETIC/i);
  expect(
    lab.console.requests.every((request) => request.method === 'GET' && request.keyMatched),
  ).toBe(true);
  expect(lab.console.requests.map((request) => request.path).join('\n')).not.toMatch(
    /\/stat\/|statistics|hotspot|cmd\/devmgr/,
  );
  expect(lab.log()).not.toMatch(
    /00:00:5e|192\.0\.2|Synthetic phone|unifi-key-SYNTHETIC|CONSOLE-MARKER/i,
  );
});

it('collects clients without calling VPN wired or Wi-Fi, and records no bytes', async () => {
  await lab.send('PUT', `/api/inventory/network-sources/${lab.id}`, { individual: true });
  const found = await vi.waitFor(async () => {
    const source = await lab.source();
    expect(source.collection).not.toBeNull();
    return source;
  });
  expect(found.collection).toMatchObject({
    failure: null,
    reading: { connected: 4, wired: 1, wireless: 1, gaps: [] },
  });
  expect(found.clients).toEqual([
    expect.objectContaining({
      hostname: 'Synthetic phone',
      mac: '00:00:5e:00:53:20',
      band: null,
      signalDbm: null,
      accessPointId: '11111111-1111-4111-8111-111111111111',
    }),
  ]);
  const rows = getSqliteHandle(lab.database.db)
    .prepare(
      'SELECT hostname, link_type, signal_dbm FROM inventory_device_sightings ORDER BY hostname',
    )
    .all();
  expect(rows).toEqual([
    { hostname: 'Synthetic desktop', link_type: 'wired', signal_dbm: null },
    { hostname: 'Synthetic phone', link_type: 'wifi', signal_dbm: null },
    { hostname: 'Synthetic teleport', link_type: 'unknown', signal_dbm: null },
    { hostname: 'Synthetic vpn', link_type: 'unknown', signal_dbm: null },
  ]);
  const consumers = (
    await lab.send<ResponseOf<typeof networkConsumerRoutes.list>>(
      'GET',
      '/api/inventory/network-consumers?period=1h',
    )
  ).sources.find((item) => item.connectionId === lab.id);
  expect(consumers).toMatchObject({ state: 'unreported', items: [] });
  await lab.send('PUT', `/api/network-traffic/sources/${lab.id}`, { recording: true });
  const recorded = await vi.waitFor(async () => {
    const body = await lab.send<ResponseOf<typeof networkTrafficRoutes.sources>>(
      'GET',
      '/api/network-traffic/sources',
    );
    const source = body.sources.find((item) => item.connectionId === lab.id);
    expect(source?.failure).toBe('turned-off');
    return source!;
  });
  expect(recorded.devices).toEqual([]);
  expect(lab.console.requests.map((request) => request.path).join('\n')).not.toMatch(/\/stat\//);
  expect(lab.log()).not.toMatch(/network traffic collection failed/);
  expect(lab.log()).not.toMatch(/00:00:5e|192\.0\.2|unifi-key-SYNTHETIC|CONSOLE-MARKER/i);
});

it('rejects a wrong key without echoing the console body', async () => {
  await lab.close();
  vi.restoreAllMocks();
  lab = await open('wrong-key-SYNTHETIC');
  const response = await lab.app.inject({
    method: 'GET',
    url: `/api/connections/${lab.id}/data`,
    headers: lab.headers,
  });
  expect(response.statusCode).toBe(502);
  expect(response.body).not.toContain('CONSOLE-MARKER');
  expect(response.body).not.toContain('wrong-key-SYNTHETIC');
  expect(lab.log()).not.toMatch(/CONSOLE-MARKER|wrong-key-SYNTHETIC|unifi-key-SYNTHETIC/);
});

it('joins band and signal only while the undocumented read and consent are on', async () => {
  await lab.close();
  vi.restoreAllMocks();
  lab = await open(UNIFI_KEY, { internalRead: true });
  const before = lab.console.requests.length;
  const summary = await lab.send<ResponseOf<typeof integrations.data>>(
    'GET',
    `/api/connections/${lab.id}/data`,
  );
  expect(summary.data).toMatchObject({ clients: { total: 4 } });
  expect(
    lab.console.requests
      .slice(before)
      .map((request) => request.path)
      .join('\n'),
  ).not.toMatch(/\/stat\//);
  await lab.send('PUT', `/api/inventory/network-sources/${lab.id}`, { individual: true });
  const found = await vi.waitFor(async () => {
    const source = await lab.source();
    expect(source.clients.length).toBeGreaterThan(0);
    return source;
  });
  expect(found.collection).toMatchObject({ failure: null, reading: { gaps: [] } });
  expect(found.clients).toEqual([
    expect.objectContaining({ hostname: 'Synthetic phone', band: '5', signalDbm: -61 }),
  ]);
  const rows = getSqliteHandle(lab.database.db)
    .prepare('SELECT hostname, signal_dbm FROM inventory_device_sightings ORDER BY hostname')
    .all();
  expect(rows).toEqual([
    { hostname: 'Synthetic desktop', signal_dbm: null },
    { hostname: 'Synthetic phone', signal_dbm: -61 },
    { hostname: 'Synthetic teleport', signal_dbm: null },
    { hostname: 'Synthetic vpn', signal_dbm: null },
  ]);
  const paths = lab.console.requests.map((request) => request.path);
  expect(paths.some((path) => path.includes('/stat/sta'))).toBe(true);
  expect(paths.some((path) => path.includes('/stat/device'))).toBe(false);
  expect(lab.log()).not.toMatch(/00:00:5e|192\.0\.2|unifi-key-SYNTHETIC|CONSOLE-MARKER/i);
});

it('reads WAN counters when the undocumented read is on and not when a classic path is refused', async () => {
  await lab.close();
  vi.restoreAllMocks();
  lab = await open(UNIFI_KEY, { internalRead: true });
  await lab.send('PUT', `/api/network-traffic/sources/${lab.id}`, { recording: true });
  const recorded = await vi.waitFor(async () => {
    const body = await lab.send<ResponseOf<typeof networkTrafficRoutes.sources>>(
      'GET',
      '/api/network-traffic/sources',
    );
    const source = body.sources.find((item) => item.connectionId === lab.id);
    expect(source?.devices.length).toBeGreaterThan(0);
    return source!;
  });
  expect(recorded.failure).toBeNull();
  expect(recorded.devices.map((item) => item.device).sort()).toEqual([
    '33333333-3333-4333-8333-333333333333:wan1',
    '33333333-3333-4333-8333-333333333333:wan2',
  ]);
  // The history route accepts every device the source list offers.
  for (const { device } of recorded.devices)
    expect(
      await lab.send(
        'GET',
        `/api/network-traffic?connectionId=${lab.id}&device=${encodeURIComponent(device)}&period=1h`,
      ),
    ).toMatchObject({ rxBytes: null });
  expect(JSON.stringify(recorded)).not.toMatch(/00:00:5e|9000/);
  expect(lab.console.requests.some((request) => request.path.includes('/stat/device'))).toBe(true);
  expect(lab.console.requests.some((request) => request.path.includes('/stat/sta'))).toBe(false);

  await lab.close();
  vi.restoreAllMocks();
  lab = await open(UNIFI_KEY, { internalRead: true, sta: 'unauthorized', device: 'redirect' });
  await lab.send('PUT', `/api/inventory/network-sources/${lab.id}`, { individual: true });
  const clients = await vi.waitFor(async () => {
    const source = await lab.source();
    expect(source.collection?.reading?.gaps).toContain('measures-unavailable');
    return source;
  });
  expect(clients.collection?.failure).toBeNull();
  expect(clients.clients[0]).toMatchObject({ signalDbm: null, band: null });
  await lab.send('PUT', `/api/network-traffic/sources/${lab.id}`, { recording: true });
  const failed = await vi.waitFor(async () => {
    const body = await lab.send<ResponseOf<typeof networkTrafficRoutes.sources>>(
      'GET',
      '/api/network-traffic/sources',
    );
    const source = body.sources.find((item) => item.connectionId === lab.id);
    expect(source?.failure).toBe('unavailable');
    return source!;
  });
  expect(failed.devices).toEqual([]);
  const reading = await lab.send<ResponseOf<typeof integrations.data>>(
    'GET',
    `/api/connections/${lab.id}/data`,
  );
  expect(reading.data).toMatchObject({ clients: { total: 4 }, unavailable: {} });
  expect(lab.log()).not.toMatch(/CONSOLE-MARKER|unifi-key-SYNTHETIC/);
});
