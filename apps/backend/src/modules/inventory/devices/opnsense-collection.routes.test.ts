/**
 * OPNsense end to end inside the app: the connection, its summary, consent, neighbors and the
 * optional Kea lease reads, against a synthetic firewall over real HTTPS. Synthetic values only.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ResponseOf, integrations, networkWifiRoutes } from '@homora/contracts';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { compareNetworkCounters } from '@homora/integrations/backend';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import * as networkPolicy from '@homora/checks';
import { createApp } from '../../../app.js';
import { createLogger } from '../../../core/logger.js';
import { createVault } from '../../../core/vault.js';
import { createTestSession } from '../../../test-support/test-auth.js';
import { makeRouterCertificate } from '../../../test-support/synthetic-ubus.js';
import { FIREWALL_HOST, startSyntheticFirewall } from '../../../test-support/synthetic-opnsense.js';
import { createIntegrationConnections } from '../../integrations/index.js';

const KEY = 'SyntheticKey1234567890AB';
const SECRET = 'SyntheticSecret1234567890';
const PRIVATE =
  /00:00:5e|192\.0\.2|2001:db8|synthetic-phone|synthetic-desktop|synthetic-v6|SyntheticSecret|SyntheticKey/i;

let certificate: { key: string; cert: string };
beforeAll(() => {
  certificate = makeRouterCertificate(FIREWALL_HOST);
});
afterAll(() => vi.restoreAllMocks());

async function open(options: { leases?: boolean } = {}) {
  const firewall = await startSyntheticFirewall(certificate);
  vi.spyOn(networkPolicy, 'authorizeDestination').mockImplementation(firewall.pinned);
  const dir = mkdtempSync(join(tmpdir(), 'homora-opnsense-'));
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
    type: 'opnsense',
    name: 'Synthetic firewall',
    url: firewall.url,
    tokenId: KEY,
    secret: SECRET,
    ca: certificate.cert,
    allowPrivate: true,
    ...(options.leases ? { readDhcpLeases: true } : {}),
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
    await firewall.close();
  };
  const log = () => logged.join('');
  const paths = () => firewall.state.exchanges.map((item) => item.url.split('?')[0]);
  return {
    firewall,
    database,
    vault,
    app,
    headers,
    send,
    id,
    source,
    collect,
    close,
    log,
    paths,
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
    version: 'OPNsense 26.7.11-amd64',
    uptimeSeconds: 3723,
    states: { current: 12, limit: 100000 },
    interfaces: [{ name: 'WAN', device: 'igc0', rxBytes: 1000, txBytes: 500 }],
    notRead: [],
  });
  expect(lab.paths()).toEqual([
    '/api/diagnostics/system/system_information',
    '/api/diagnostics/system/system_time',
    '/api/diagnostics/firewall/pf_states',
    '/api/diagnostics/interface/get_interface_statistics',
  ]);
  expect(lab.paths().join('')).not.toMatch(/\?|resolve|kea|get_arp|get_ndp/);
  expect(JSON.stringify(reading)).not.toMatch(PRIVATE);
  expect(lab.log()).toContain('/api/connections/');
  expect(lab.log()).not.toMatch(PRIVATE);
});

it('gives two counter samples that compare, and shows a restart between samples', async () => {
  let now = 1_000_000;
  const connections = createIntegrationConnections(lab.database.db, lab.vault, () => now);
  const first = (await connections.networkCounters(lab.id))!;
  now += 60_000;
  Object.assign(lab.firewall.state.data, { uptime: 3783, rx: 61_000, tx: 500 });
  const second = (await connections.networkCounters(lab.id))!;
  expect(compareNetworkCounters(first, second, 120_000)).toEqual([
    {
      names: ['WAN'],
      device: 'igc0',
      status: 'ok',
      rxBytes: 60_000,
      txBytes: 0,
      windowMs: 60_000,
    },
  ]);
  lab.firewall.reboot();
  now += 60_000;
  const third = (await connections.networkCounters(lab.id))!;
  expect(compareNetworkCounters(second, third, 120_000)).toMatchObject([{ status: 'restarted' }]);
  expect(JSON.stringify([first, second, third])).not.toMatch(/00:00:5e|192\.0\.2|2001:db8/);
});

it('collects neighbors only after consent, and a neighbor is not presence', async () => {
  const found = await lab.collect();
  expect(lab.paths()).toEqual([
    '/api/diagnostics/interface/get_arp',
    '/api/diagnostics/interface/get_ndp',
    '/api/diagnostics/interface/get_interface_statistics',
  ]);
  expect(found.collection).toMatchObject({
    failure: null,
    reading: {
      connected: null,
      wired: null,
      wireless: null,
      gaps: ['presence-unknown'],
      accessPoints: [],
    },
  });
  const rows = getSqliteHandle(lab.database.db)
    .prepare(
      'SELECT hostname, presence, link_type FROM inventory_device_sightings ORDER BY hostname',
    )
    .all();
  expect(rows).toEqual([{ hostname: 'synthetic-phone', presence: 0, link_type: 'unknown' }]);
  const connections = createIntegrationConnections(lab.database.db, lab.vault);
  expect(await connections.networkClients(lab.id)).toMatchObject({
    accessPoints: null,
    gaps: ['presence-unknown'],
    notObserved: ['wired', 'wireless'],
    clients: [
      expect.objectContaining({
        mac: '00:00:5e:00:53:01',
        hostname: 'synthetic-phone',
        address: '192.0.2.21',
        online: false,
        linkType: 'unknown',
        band: null,
        signalDbm: null,
      }),
    ],
  });
  expect(lab.log()).not.toMatch(/SyntheticSecret|SyntheticKey/);
});

it('reads Kea leases only when the field is on, and a refused lease read keeps the neighbors', async () => {
  await lab.close();
  lab = await open({ leases: true });
  const found = await lab.collect();
  expect(lab.paths()).toEqual([
    '/api/diagnostics/interface/get_arp',
    '/api/diagnostics/interface/get_ndp',
    '/api/kea/leases4/search',
    '/api/kea/leases6/search',
    '/api/diagnostics/interface/get_interface_statistics',
  ]);
  expect(found.collection).toMatchObject({
    reading: { connected: null, wired: null, wireless: null, gaps: ['presence-unknown'] },
  });
  const names = () =>
    getSqliteHandle(lab.database.db)
      .prepare(
        'SELECT hostname, presence FROM inventory_device_sightings WHERE ended_at IS NULL ORDER BY hostname',
      )
      .all();
  expect(names()).toEqual([
    { hostname: 'synthetic-desktop', presence: 0 },
    { hostname: 'synthetic-phone', presence: 0 },
    { hostname: 'synthetic-v6', presence: 0 },
  ]);

  lab.firewall.state.exchanges.length = 0;
  lab.firewall.state.leasesStatus = 403;
  await lab.send('PUT', `/api/inventory/network-sources/${lab.id}`, { individual: true });
  const refused = await vi.waitFor(async () => {
    const source = await lab.source();
    expect(source.collection?.reading?.gaps).toContain('leases-unavailable');
    return source;
  });
  expect(lab.paths()).toEqual([
    '/api/diagnostics/interface/get_arp',
    '/api/diagnostics/interface/get_ndp',
    '/api/kea/leases4/search',
    '/api/kea/leases6/search',
    '/api/diagnostics/interface/get_interface_statistics',
  ]);
  expect(refused.collection).toMatchObject({
    failure: null,
    reading: {
      connected: null,
      gaps: ['presence-unknown', 'leases-unavailable'],
    },
  });
  // The reading is incomplete, so the lease rows stay listed and none of them becomes present.
  expect(names()).toEqual([
    { hostname: 'synthetic-desktop', presence: 0 },
    { hostname: 'synthetic-phone', presence: 0 },
    { hostname: 'synthetic-v6', presence: 0 },
  ]);

  const refusedAt = refused.collection?.attemptedAt ?? 0;
  lab.firewall.state.exchanges.length = 0;
  lab.firewall.state.leasesStatus = 404;
  await lab.send('PUT', `/api/inventory/network-sources/${lab.id}`, { individual: true });
  await vi.waitFor(async () => {
    const source = await lab.source();
    expect(source.collection?.attemptedAt).toBeGreaterThan(refusedAt);
    expect(source.collection?.reading?.gaps).toContain('leases-unavailable');
    expect(source.collection?.failure).toBeNull();
  });
  expect(names()).toEqual([
    { hostname: 'synthetic-desktop', presence: 0 },
    { hostname: 'synthetic-phone', presence: 0 },
    { hostname: 'synthetic-v6', presence: 0 },
  ]);
});

it('says the key was rejected and keeps the secret out of the answer and the log', async () => {
  lab.firewall.state.secret = 'SyntheticSecretChanged0001';
  const connections = createIntegrationConnections(lab.database.db, lab.vault);
  await expect(connections.networkClients(lab.id)).rejects.toMatchObject({
    networkFailure: 'auth',
    message: 'OPNsense rejected the API key.',
  });
  const response = await lab.app.inject({
    method: 'GET',
    url: `/api/connections/${lab.id}/data`,
    headers: lab.headers,
  });
  expect(response.statusCode).toBe(502);
  expect(response.body).not.toMatch(PRIVATE);
  expect(lab.log()).not.toMatch(PRIVATE);
});
