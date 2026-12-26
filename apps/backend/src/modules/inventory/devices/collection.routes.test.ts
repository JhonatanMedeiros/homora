/**
 * Individual collection end to end on synthetic data: consent, the Omada reads behind a mocked
 * network, what is stored, the Wi-Fi view and what a failure or an absence leaves on screen.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDatabase, getSqliteHandle } from '@homora/db';
import type { HouseContext, ResponseOf, networkWifiRoutes } from '@homora/contracts';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createApp } from '../../../app.js';
import * as network from '../../../core/network/network-request.js';
import { createVault } from '../../../core/vault.js';
import { createTestSession } from '../../../test-support/test-auth.js';

// Synthetic values only: nothing here identifies a real Controller, site, device or client.
const SITE_A = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const SITE_B = 'bbbbbbbbbbbbbbbbbbbbbbbb';
const PHONE = '00-00-5E-00-53-01';
const AP_1 = '00-00-5E-00-53-A1';
const AP_2 = '00-00-5E-00-53-A2';

type Site = { clients: unknown[]; refused?: boolean; history?: boolean };
let sites: Record<string, Site>;
let requests: string[];
/** Held back until a test lets the client list answer. */
let held: Promise<void> | undefined;

const envelope = (result: unknown, errorCode = 0) => ({ errorCode, msg: 'Success.', result });
const grid = (rows: unknown[], pageSize: number) =>
  envelope({ totalRows: rows.length, currentPage: 1, currentSize: pageSize, data: rows });
const phone = (apMac: string, apName: string, rssi = -60) => ({
  mac: PHONE,
  name: 'Synthetic phone',
  ip: '192.0.2.21',
  active: true,
  wireless: true,
  apMac,
  apName,
  radioId: 1,
  rssi,
});
const desktop = {
  mac: '00-00-5E-00-53-03',
  name: 'Synthetic desktop',
  active: true,
  wireless: false,
};

function answer(url: URL) {
  if (url.pathname.includes('/authorize/token'))
    return envelope({ accessToken: 'access-1', expiresIn: 7200 });
  requests.push(url.pathname);
  if (url.pathname.endsWith('/sites'))
    return grid(
      Object.keys(sites).map((siteId) => ({ siteId })),
      50,
    );
  if (url.pathname.endsWith('/history-enable')) {
    const on = Object.values(sites).every((site) => site.history !== false);
    return envelope({ clientStatEnable: on, clientsDataEnable: on });
  }
  const site = sites[url.pathname.split('/sites/')[1]!.split('/')[0]!]!;
  if (url.pathname.endsWith('/devices'))
    return grid(
      [
        { mac: AP_1, type: 'ap', status: 1, name: 'Synthetic AP hall' },
        { mac: AP_2, type: 'ap', status: 1, name: 'Synthetic AP office' },
      ],
      50,
    );
  if (site.refused) return envelope(null, -1);
  const page = Number(url.searchParams.get('page'));
  const rows = site.clients.slice((page - 1) * 100, page * 100);
  return envelope({ totalRows: site.clients.length, currentPage: page, data: rows });
}

async function open() {
  const dir = mkdtempSync(join(tmpdir(), 'homora-collection-'));
  const path = join(dir, 'db.sqlite');
  const database = createDatabase(path);
  const { auth, cookie } = createTestSession();
  const app = createApp(database.db, 5173, auth, createVault(path));
  const headers = { origin: 'http://localhost:5173', cookie };
  const send = async <T>(method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, body?: object) => {
    const response = await app.inject({ method, url, headers, payload: body });
    if (response.statusCode >= 300)
      throw new Error(`${method} ${url} answered ${response.statusCode} ${response.body}`);
    return response.json() as T;
  };
  const connect = async (name: string, siteId: string) =>
    (
      await send<{ id: number }>('POST', '/api/connections', {
        type: 'omada',
        name,
        url: 'https://omada.example.test',
        omadacId: 'cccccccccccccccccccccccccccccccc',
        siteId,
        tokenId: 'client-id-SYNTHETIC',
        secret: 'client-secret-SYNTHETIC',
        allowPrivate: true,
      })
    ).id;
  const wifi = async () =>
    (await send<ResponseOf<typeof networkWifiRoutes.list>>('GET', '/api/inventory/network-wifi'))
      .sources;
  const source = async (id: number) => (await wifi()).find((item) => item.connectionId === id)!;
  /** Turning collection on reads at once; waits for the attempt made after `since`. */
  const collect = async (id: number, since = 0) => {
    await send('PUT', `/api/inventory/network-sources/${id}`, { individual: true });
    return vi.waitFor(async () => {
      const found = await source(id);
      expect(found.collection?.attemptedAt).toBeGreaterThan(since);
      return found;
    });
  };
  const close = async () => {
    await app.close();
    database.close();
    rmSync(dir, { recursive: true, force: true });
  };
  return { app, sqlite: getSqliteHandle(database.db), send, connect, wifi, source, collect, close };
}

let lab: Awaited<ReturnType<typeof open>>;
beforeEach(async () => {
  sites = {
    [SITE_A]: { clients: [phone(AP_1, 'Synthetic AP hall'), desktop] },
    [SITE_B]: { clients: [phone(AP_2, 'Synthetic AP office')] },
  };
  requests = [];
  held = undefined;
  vi.spyOn(network, 'getAuthorizedResponse').mockImplementation(async (url) => {
    const body = JSON.stringify(answer(new URL(String(url))));
    if (held && String(url).includes('/clients')) await held;
    return { status: 200, body };
  });
  lab = await open();
});
afterEach(async () => {
  await lab.close();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const sightingCount = () =>
  lab.sqlite.prepare('SELECT count(*) AS n FROM inventory_device_sightings').get()!.n;
const later = (ms: number) => vi.setSystemTime(Date.now() + ms);

it('asks a connection for nothing about clients until consent is given', async () => {
  const id = await lab.connect('Site A', SITE_A);
  const found = await lab.source(id);
  expect(found).toMatchObject({
    collects: true,
    individual: false,
    collection: null,
    clients: [],
  });
  expect(requests).toEqual([]);
  expect(sightingCount()).toBe(0);
});

it('keeps sites apart and counts clients per access point and band, zero included', async () => {
  const a = await lab.connect('Site A', SITE_A);
  const b = await lab.connect('Site B', SITE_B);
  const first = await lab.collect(a);
  const second = await lab.collect(b);
  expect(first.collection).toMatchObject({
    current: true,
    failure: null,
    reading: { gaps: [], connected: 2, wired: 1, wireless: 1, unattributed: 0 },
  });
  expect(first.collection!.reading!.accessPoints).toEqual([
    {
      id: '00:00:5e:00:53:a1',
      name: 'Synthetic AP hall',
      state: 'connected',
      clients: { '2.4': 0, '5': 1, '6': 0, unknown: 0 },
    },
    expect.objectContaining({ clients: { '2.4': 0, '5': 0, '6': 0, unknown: 0 } }),
  ]);
  expect(first.clients).toEqual([
    expect.objectContaining({ accessPointId: '00:00:5e:00:53:a1', signalDbm: -60, device: null }),
  ]);
  // The same hardware address on two sites is two readings, never one device.
  expect(second.clients).toEqual([expect.objectContaining({ accessPointId: '00:00:5e:00:53:a2' })]);
  expect(sightingCount()).toBe(3);
  // Nothing of this reaches the aggregate summary or the portable file.
  const summary = await lab.app.inject({
    method: 'GET',
    url: `/api/connections/${a}/data`,
    headers: { cookie: 'homora.session_token=test-session' },
  });
  expect(summary.body).not.toMatch(/Synthetic phone|00-00-5E|00:00:5e|192\.0\.2\.21/u);
});

it('says nothing about where a missing client went and never calls it roaming', async () => {
  const id = await lab.connect('Site A', SITE_A);
  const before = await lab.collect(id);
  vi.useFakeTimers({ toFake: ['Date'] });
  sites[SITE_A] = { clients: [desktop] };
  later(60_000);
  const gap = await lab.collect(id, before.collection!.attemptedAt);
  expect(gap.clients).toEqual([]);
  // The interval is left as it was: an absence ends nothing and moves nothing.
  const kept = () =>
    lab.sqlite
      .prepare(
        `SELECT access_point_name AS ap, signal_dbm AS signal, ended_at AS ended
         FROM inventory_device_sightings WHERE external_id='00:00:5e:00:53:01' ORDER BY id`,
      )
      .all();
  expect(kept()).toEqual([{ ap: 'Synthetic AP hall', signal: -60, ended: null }]);

  sites[SITE_A] = { clients: [phone(AP_2, 'Synthetic AP office', -71)] };
  later(60_000);
  const back = await lab.collect(id, gap.collection!.attemptedAt);
  expect(back.clients).toEqual([expect.objectContaining({ accessPointId: '00:00:5e:00:53:a2' })]);
  expect(kept()).toEqual([
    { ap: 'Synthetic AP hall', signal: -60, ended: expect.any(Number) as number },
    { ap: 'Synthetic AP office', signal: -71, ended: null },
  ]);
});

it('keeps one interval when an access point is only renamed', async () => {
  const id = await lab.connect('Site A', SITE_A);
  const before = await lab.collect(id);
  vi.useFakeTimers({ toFake: ['Date'] });
  sites[SITE_A] = { clients: [phone(AP_1, 'Synthetic AP corridor')] };
  later(60_000);
  await lab.collect(id, before.collection!.attemptedAt);
  expect(
    lab.sqlite
      .prepare(
        `SELECT access_point_name AS ap, first_seen_at AS first, ended_at AS ended
         FROM inventory_device_sightings WHERE external_id='00:00:5e:00:53:01' ORDER BY id`,
      )
      .all(),
  ).toEqual([
    { ap: 'Synthetic AP corridor', first: before.collection!.reading!.observedAt, ended: null },
  ]);
});

it('keeps the last reading, out of date, when a site is refused, and leaves the other alone', async () => {
  const a = await lab.connect('Site A', SITE_A);
  const b = await lab.connect('Site B', SITE_B);
  const before = await lab.collect(a);
  vi.useFakeTimers({ toFake: ['Date'] });
  sites[SITE_A]!.refused = true;
  later(300_000);
  const failed = await lab.collect(a, before.collection!.attemptedAt);
  expect(failed.collection).toMatchObject({
    failure: 'refused',
    current: false,
    reading: { observedAt: before.collection!.reading!.observedAt, connected: 2 },
  });
  expect((await lab.collect(b)).collection).toMatchObject({ failure: null, current: true });
});

it('does not turn a client history switched off in the source into a zero', async () => {
  sites[SITE_A] = { clients: [], history: false };
  const id = await lab.connect('Site A', SITE_A);
  const found = await lab.collect(id);
  expect(found.collection!.reading!.gaps).toEqual(['collection-disabled']);
  expect(sightingCount()).toBe(0);
});

it('lists a linked client under its record, and drops everything with consent or the connection', async () => {
  const id = await lab.connect('Site A', SITE_A);
  const read = await lab.collect(id);
  const { uid } = await lab.send<{ uid: string }>('POST', '/api/inventory/network-devices', {
    name: 'My phone',
    categoryUid: 'category-network',
  });
  await lab.send(
    'POST',
    `/api/inventory/network-devices/${uid}/sightings/${read.clients[0]!.id}/link`,
  );
  expect((await lab.source(id)).clients[0]!.device).toEqual({
    uid,
    name: 'My phone',
    icon: '',
    deviceType: null,
  });
  const sheet = await lab.send<{ state: string; sightings: object[] }>(
    'GET',
    `/api/inventory/network-devices/${uid}`,
  );
  expect(sheet.state).toBe('online');
  expect(sheet.sightings[0]).toMatchObject({
    accessPoint: 'Synthetic AP hall',
    band: '5',
    signalDbm: -60,
  });

  await lab.send('PUT', `/api/inventory/network-sources/${id}`, { individual: false });
  expect(await lab.source(id)).toMatchObject({ collection: null, clients: [] });

  await lab.send('PUT', `/api/inventory/network-sources/${id}`, { individual: false, erase: true });
  expect(sightingCount()).toBe(0);
});

it('asks for consent again after the connection changes', async () => {
  const id = await lab.connect('Site A', SITE_A);
  await lab.collect(id);
  await lab.send('PUT', `/api/connections/${id}`, { name: 'Renamed' });
  expect(await lab.source(id)).toMatchObject({ individual: false, collection: null, clients: [] });
});

it('stores nothing from a read that consent was withdrawn during', async () => {
  const id = await lab.connect('Site A', SITE_A);
  let release!: () => void;
  held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await lab.send('PUT', `/api/inventory/network-sources/${id}`, { individual: true });
  await vi.waitFor(() => expect(requests.some((path) => path.endsWith('/clients'))).toBe(true));
  await lab.send('PUT', `/api/inventory/network-sources/${id}`, { individual: false });
  release();
  // The read finishes by asking for the access points; only then is there something to store.
  await vi.waitFor(() => expect(requests.some((path) => path.endsWith('/devices'))).toBe(true));
  await new Promise((resolve) => {
    setImmediate(resolve);
  });
  expect(sightingCount()).toBe(0);
  expect(
    lab.sqlite.prepare('SELECT collection FROM inventory_device_sources').get()!.collection,
  ).toBeNull();
});

it('counts everyone but says so when the unlinked readings kept are fewer', async () => {
  sites[SITE_A] = {
    clients: Array.from({ length: 620 }, (_, index) => ({
      mac: `00-00-5E-01-${String(Math.floor(index / 100)).padStart(2, '0')}-${String(index % 100).padStart(2, '0')}`,
      active: true,
      wireless: true,
      apMac: AP_1,
      radioId: 0,
    })),
  };
  const id = await lab.connect('Site A', SITE_A);
  const found = await lab.collect(id);
  expect(found.collection!.reading).toMatchObject({ connected: 620, gaps: ['waiting-limit'] });
  expect(found.collection!.reading!.accessPoints[0]!.clients['2.4']).toBe(620);
  expect(found.clients).toHaveLength(500);
});

it('shows a measured signal beside the floor plan and says when an access point stops answering', async () => {
  const id = await lab.connect('Site A', SITE_A);
  const read = await lab.collect(id);
  const place = await lab.send<{ uid: string }>('POST', '/api/inventory/locations', {
    name: 'Synthetic study',
    parentUid: null,
  });
  const handset = await lab.send<{ uid: string }>('POST', '/api/inventory/network-devices', {
    name: 'My phone',
    categoryUid: 'category-network',
  });
  await lab.send(
    'POST',
    `/api/inventory/network-devices/${handset.uid}/sightings/${read.clients[0]!.id}/link`,
  );
  const ap = await lab.send<{ uid: string }>('POST', '/api/inventory/assets', {
    name: 'Hall point',
    categoryUid: 'category-network',
  });
  await lab.send('POST', '/api/inventory/topology/links', {
    fromUid: ap.uid,
    to: { type: 'access-point', connectionId: id, key: '00:00:5e:00:53:a1' },
    label: '',
  });
  const context = () => lab.send<HouseContext>('GET', '/api/inventory/house/context');
  const point = async () => (await context()).equipment.find((item) => item.uid === ap.uid);

  // The record is at no location yet, so there is nowhere to show the measurement.
  expect((await context()).measured).toEqual([]);
  expect(await point()).toMatchObject({ unavailable: null, deviceType: 'access-point' });
  lab.sqlite
    .prepare(
      'UPDATE inventory_assets SET location_id=(SELECT id FROM inventory_locations WHERE uid=?) WHERE uid=?',
    )
    .run(place.uid, handset.uid);
  expect((await context()).measured).toEqual([
    {
      locationUid: place.uid,
      deviceUid: handset.uid,
      name: 'My phone',
      signalDbm: -60,
      band: '5',
      observedAt: read.collection!.reading!.observedAt,
    },
  ]);

  // Out of date, the same reading is no longer a measurement of anything now.
  vi.useFakeTimers({ toFake: ['Date'] });
  later(60 * 60_000);
  expect((await context()).measured).toEqual([]);
  vi.useRealTimers();

  const down = vi.mocked(network.getAuthorizedResponse).getMockImplementation()!;
  vi.mocked(network.getAuthorizedResponse).mockImplementation(async (url, ...rest) => {
    const response = await down(url, ...rest);
    if (!String(url).includes('/devices')) return response;
    return {
      ...response,
      body: response.body.replace(
        `"status":1,"name":"Synthetic AP hall"`,
        `"status":0,"name":"Synthetic AP hall"`,
      ),
    };
  });
  await lab.send('PUT', `/api/inventory/network-sources/${id}`, { individual: true });
  await vi.waitFor(async () => expect(await point()).toMatchObject({ unavailable: 'offline' }), {
    timeout: 4000,
  });
});
