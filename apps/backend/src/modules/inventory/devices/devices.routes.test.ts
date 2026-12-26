/** Network devices through the API, fed by a synthetic source. No controller is contacted. */
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  Topology,
  DeviceSource,
  ImportPreview,
  NetworkDeviceDetail,
  NetworkDevicePage,
  DeviceSighting,
} from '@homora/contracts';
import { DEVICE_LIMITS } from '@homora/shared';
import { inventoryApp, type InventoryApp } from '../../../test-support/inventory-app.js';
import { createMcp } from '../../agents/mcp/index.js';
import { getDevice, listDevices } from './device-views.js';
import { resetDeviceSource, withdrawAllConsent } from './device-sources.js';
import { purgeSightings, recordSightings, type SightingBatch } from './sightings.js';

const SYNTHETIC = 'synthetic-controller';
const PHONE_MAC = 'da:11:22:33:44:55';
const NAS_MAC = '00:11:22:33:44:55';

let lab: InventoryApp;
beforeEach(async () => {
  lab = await inventoryApp(':memory:', { collectsDevices: (type) => type === SYNTHETIC });
});
afterEach(() => lab.close());

const connection = (name = 'Lab controller', type = SYNTHETIC) =>
  Number(
    lab.sqlite
      .prepare('INSERT INTO integration_instances(type, name) VALUES (?, ?) RETURNING id')
      .get(type, name)!.id,
  );
const consent = (id: number, individual = true, erase = false) =>
  lab.call('PUT', `/api/inventory/network-sources/${id}`, { individual, erase });
const network = async (name: string) => {
  await lab.send('POST', '/api/inventory/networks', { name });
  const uid = String(
    lab.sqlite.prepare('SELECT uid FROM inventory_networks WHERE name = ?').get(name)!.uid,
  );
  await lab.send('POST', `/api/inventory/networks/${uid}/subnets`, {
    name: `${name} LAN`,
    cidr: '192.0.2.0/24',
  });
  const subnet = String(
    lab.sqlite.prepare('SELECT uid FROM inventory_subnets WHERE name = ?').get(`${name} LAN`)!.uid,
  );
  return { uid, subnet };
};
const register = async (name: string, more: object = {}) =>
  (
    await lab.send<{ uid: string }>('POST', '/api/inventory/network-devices', {
      name,
      categoryUid: 'category-network',
      ...more,
    })
  ).uid;
const linkServices = async (uid: string, links: { monitorId: number; primary: boolean }[]) => {
  const { version } = await lab.send<{ version: number }>('GET', `/api/inventory/assets/${uid}`);
  await lab.send('PUT', `/api/inventory/assets/${uid}/monitors`, { version, links });
};
const list = (query = '') =>
  lab.send<NetworkDevicePage>('GET', `/api/inventory/network-devices${query}`);
const device = (uid: string) =>
  lab.send<NetworkDeviceDetail>('GET', `/api/inventory/network-devices/${uid}`);
const sources = () =>
  lab.send<{ sources: DeviceSource[]; unlinked: DeviceSighting[] }>(
    'GET',
    '/api/inventory/network-sources',
  );
const held = (table = 'inventory_device_sightings') =>
  Number(lab.sqlite.prepare(`SELECT count(*) AS n FROM ${table}`).get()!.n);

type Item = SightingBatch['sightings'][number];
const collect = (
  connectionId: number,
  items: Item[],
  more: Partial<SightingBatch> = {},
  now = Date.now(),
) =>
  recordSightings(
    lab.sqlite,
    {
      connectionId,
      generation: 1,
      observedAt: now,
      intervalSeconds: 60,
      sightings: items,
      ...more,
    },
    now,
  );
const item = (externalId: string, more: Partial<Item> = {}): Item => ({
  externalId,
  presence: true,
  ...more,
});
const sightingPath = (uid: string, id: number, action: 'link' | 'unlink') =>
  `/api/inventory/network-devices/${uid}/sightings/${id}/${action}`;
const linkFirst = async (uid: string) => {
  const [waiting] = (await sources()).unlinked;
  await lab.send('POST', `/api/inventory/network-devices/${uid}/sightings/${waiting!.id}/link`);
  return waiting!;
};

const archive = async (uid: string) => {
  const { version } = await lab.send<{ version: number }>('GET', `/api/inventory/assets/${uid}`);
  await lab.send('POST', `/api/inventory/assets/${uid}/retirement`, {
    version,
    mode: 'archive',
    on: new Date().toISOString().slice(0, 10),
  });
};
const restore = async (uid: string) => {
  const { version } = await lab.send<{ version: number }>('GET', `/api/inventory/assets/${uid}`);
  await lab.send('POST', `/api/inventory/assets/${uid}/restore`, {
    version,
    on: new Date().toISOString().slice(0, 10),
    rack: false,
    host: false,
    addresses: [],
  });
};

const bandRows = (id: string) =>
  lab.sqlite
    .prepare(
      'SELECT band, signal_dbm, ended_at FROM inventory_device_sightings WHERE external_id = ? ORDER BY first_seen_at',
    )
    .all(id);

it('keeps missing band measurements within an interval and splits known changes', async () => {
  const source = connection();
  await consent(source);
  const now = Date.now();
  const read = (id: string, band: Item['band'], offset: number, more: Partial<Item> = {}) =>
    collect(
      source,
      [item(id, { band, signalDbm: offset === 1 ? null : -50, ...more })],
      {},
      now + offset * 1000,
    );
  read('same', '5', 0);
  read('same', null, 1);
  expect(bandRows('same')).toEqual([{ band: '5', signal_dbm: null, ended_at: null }]);
  read('same', '5', 2);
  expect(bandRows('same')).toHaveLength(1);
  read('change', '5', 0);
  read('change', null, 1);
  read('change', '2.4', 2);
  expect(bandRows('change')).toEqual([
    { band: '5', signal_dbm: null, ended_at: now + 2000 },
    { band: '2.4', signal_dbm: -50, ended_at: null },
  ]);
  read('fill', null, 0);
  read('fill', '5', 1);
  expect(bandRows('fill')).toEqual([{ band: '5', signal_dbm: null, ended_at: null }]);
  read('move', '5', 0, { accessPointKey: 'ap1' });
  read('move', null, 1, { accessPointKey: 'ap2' });
  expect(bandRows('move')).toEqual([
    { band: '5', signal_dbm: -50, ended_at: now + 1000 },
    { band: null, signal_dbm: null, ended_at: null },
  ]);
});

describe('quick filters and attention', () => {
  it('counts what each filter lists, by the typed or reported connection, and says why', async () => {
    const source = connection();
    await consent(source);
    const weak = await register('Door camera');
    const wired = await register('Desktop', { linkType: 'wired' });
    const conflicted = await register('Printer', { linkType: 'wired', macs: [NAS_MAC] });
    await register('Old disk', { macs: [NAS_MAC] });
    collect(source, [
      item('camera', { linkType: 'wifi', signalDbm: -74, accessPointKey: 'ap-hall' }),
    ]);
    await linkFirst(weak);

    const all = await list();
    expect(all.counts).toEqual({
      all: 4,
      online: 1,
      wifi: 1,
      wired: 2,
      attention: 3,
      onlineWifi: 1,
      onlineWired: 0,
      observed: 1,
    });
    expect(all.attention.map((entry) => [entry.name, entry.reasons])).toEqual([
      ['Door camera', ['weak-signal']],
      ['Old disk', ['conflict']],
      ['Printer', ['conflict']],
    ]);
    const camera = all.items.find((entry) => entry.uid === weak)!;
    expect(camera.connection).toMatchObject({ accessPoint: 'ap-hall', signalDbm: -74 });
    expect(camera.usage).toBeNull();
    expect(all.items.find((entry) => entry.uid === wired)!.connection).toBeNull();

    expect((await list('?link=wifi')).items.map((entry) => entry.uid)).toEqual([weak]);
    const attention = await list('?attention=1');
    expect(attention.total).toBe(3);
    // The counts describe the search, not the filter that is pressed.
    expect(attention.counts.all).toBe(4);
    expect((await list('?q=printer')).counts).toMatchObject({ all: 1, wired: 1, attention: 1 });

    await lab.send('POST', '/api/inventory/topology/links', {
      fromUid: wired,
      to: { type: 'device', uid: conflicted, medium: 'cable' },
    });
    expect((await device(wired)).peer).toEqual({
      uid: conflicted,
      name: 'Printer',
      medium: 'cable',
    });
  });
});

const moved = (index: number) =>
  item('laptop', { hostname: `host-${index}`, linkType: 'wifi', accessPointKey: `ap-${index}` });

/** The most rows any one query on the sightings returned while `run` did its reading. */
async function sightingRows(run: () => Promise<unknown>) {
  const prepare = lab.sqlite.prepare.bind(lab.sqlite);
  let most = 0;
  const spy = vi.spyOn(lab.sqlite, 'prepare').mockImplementation((text) => {
    const statement = prepare(text);
    if (/from "inventory_device_sightings"/u.test(text)) {
      const all = statement.all.bind(statement) as (...params: unknown[]) => unknown[];
      statement.all = ((...params: unknown[]) => {
        const rows = all(...params);
        most = Math.max(most, rows.length);
        return rows;
      }) as typeof statement.all;
    }
    return statement;
  });
  await run();
  spy.mockRestore();
  return most;
}

describe('what the list reads', () => {
  it('leaves ended intervals unread, except to search by a name the device had', async () => {
    const source = connection();
    await consent(source);
    const uid = await register('Laptop');
    const start = Date.now() - 60_000;
    collect(source, [moved(0)], {}, start);
    await linkFirst(uid);
    for (let index = 1; index < 10; index++)
      collect(source, [moved(index)], {}, start + index * 1000);
    expect(held()).toBe(10);

    expect(await sightingRows(() => list())).toBe(1);
    expect((await list('?q=host-3')).items.map((entry) => entry.uid)).toEqual([uid]);
  });

  it('keeps a device that does not answer within the names that need a look', async () => {
    // Twenty devices that share an address come first by name, which is all that is listed.
    for (let index = 0; index < 20; index++)
      await register(`Box ${String(index).padStart(2, '0')}`, { macs: [NAS_MAC] });
    const zebra = await register('Zebra');
    const monitorId = lab.service('Files', 'https://files.example.test');
    await linkServices(zebra, [{ monitorId, primary: true }]);

    const page = listDevices(
      lab.sqlite,
      () =>
        new Map([
          [monitorId, { status: 'unavailable', stale: false, checkedAt: new Date().toISOString() }],
        ]),
      {},
    );
    expect(page.counts.attention).toBe(21);
    expect(page.attention).toHaveLength(20);
    expect(page.attention[0]).toEqual({ uid: zebra, name: 'Zebra', reasons: ['offline'] });
    expect(page.attention[1]!.name).toBe('Box 00');
  });
});

describe('without any controller', () => {
  it('registers, searches and filters devices, with services and a confirmed host', async () => {
    expect(await list()).toMatchObject({ items: [], total: 0, registered: 0 });
    expect(await sources()).toEqual({ sources: [], unlinked: [] });

    const server = await lab.asset('Rack server', 'category-server');
    const monitorId = lab.service('Files', 'https://files.example.test');
    const uid = await register('Media box', {
      icon: 'lucide:server',
      tags: ['Living Room'],
      linkType: 'wired',
      macs: [NAS_MAC.toUpperCase().replaceAll(':', '-')],
      hostUid: server.uid,
      notes: 'Behind the television',
    });
    await linkServices(uid, [{ monitorId, primary: true }]);
    await register('Phone', { linkType: 'wifi', macs: [PHONE_MAC] });

    expect(await device(uid)).toMatchObject({
      name: 'Media box',
      tags: ['living-room'],
      notes: 'Behind the television',
      standalone: true,
      state: 'unknown',
      stateBasis: null,
      lastSeen: null,
      host: { uid: server.uid, name: 'Rack server' },
      macs: [{ mac: NAS_MAC, randomized: false, origin: 'typed' }],
      services: [{ name: 'Files', primary: true }],
      sightings: [],
    });
    expect((await device((await list('?q=phone')).items[0]!.uid)).macs[0]!.randomized).toBe(true);
    for (const query of ['television', 'living-room', '00:11:22', 'rack server', 'media'])
      expect((await list(`?q=${encodeURIComponent(query)}`)).items.map((d) => d.name)).toEqual([
        'Media box',
      ]);
    expect((await list('?link=wifi')).items.map((d) => d.name)).toEqual(['Phone']);
    expect((await list('?state=unknown&source=manual')).total).toBe(2);
    expect(await list('?state=online')).toMatchObject({ total: 0, registered: 2 });
  });

  it('adopts equipment already in the inventory and keeps it when removed', async () => {
    const nas = await lab.asset('Office NAS', 'category-nas', { serial: 'SN-1' });
    await lab.send('POST', `/api/inventory/network-devices/${nas.uid}`, {});
    expect(await device(nas.uid)).toMatchObject({ standalone: false, version: nas.version });
    expect(held('inventory_assets')).toBe(1);
    expect(
      (await lab.call('POST', `/api/inventory/network-devices/${nas.uid}`, {})).statusCode,
    ).toBe(409);
    await lab.send('DELETE', `/api/inventory/network-devices/${nas.uid}`);
    expect(await list()).toMatchObject({ registered: 0 });
    expect(await lab.send('GET', `/api/inventory/assets/${nas.uid}`)).toMatchObject({
      serial: 'SN-1',
    });
  });

  it('deletes a registered device without touching its services or equipment host', async () => {
    const server = await lab.asset('Host', 'category-server');
    const monitorId = lab.service('Files', 'https://files.example.test');
    const uid = await register('Guest', { hostUid: server.uid });
    await linkServices(uid, [{ monitorId, primary: false }]);
    await lab.send('DELETE', `/api/inventory/network-devices/${uid}`);
    expect(held('inventory_assets')).toBe(1);
    expect(held('services')).toBe(1);
    expect(held('monitors')).toBe(1);
  });

  it('refuses a host that leads back, a component and a stale version', async () => {
    const first = await register('A');
    const second = await register('B', { hostUid: first });
    const disk = await lab.asset('Disk', 'category-disk');
    const edit = async (uid: string, more: object) =>
      lab.call('PUT', `/api/inventory/network-devices/${uid}`, {
        name: 'A',
        version: (await device(uid)).version,
        ...more,
      });
    expect((await edit(first, { hostUid: second })).json()).toMatchObject({
      code: 'inventory-invalid',
    });
    expect((await edit(first, { hostUid: first })).json()).toMatchObject({
      code: 'inventory-invalid',
    });
    expect((await edit(first, { hostUid: disk.uid })).json()).toMatchObject({
      code: 'inventory-category-kind',
    });
    expect((await edit(first, { version: 99 })).statusCode).toBe(409);
    expect((await edit(first, { macs: ['nonsense'] })).statusCode).toBe(400);
  });
});

describe('identity', () => {
  it('keeps two devices with one address in two networks apart', async () => {
    const home = await network('Home');
    const guests = await network('Guests');
    const [first, second] = [await register('Printer'), await register('Camera')];
    for (const [assetUid, subnetUid] of [
      [first, home.subnet],
      [second, guests.subnet],
    ])
      await lab.send('POST', '/api/inventory/addresses', {
        subnetUid,
        address: '192.0.2.10',
        status: 'assigned',
        assetUid,
      });
    const id = connection();
    await consent(id);
    collect(id, [item('a', { networkUid: guests.uid, address: '192.0.2.10' })]);
    await linkFirst(second);
    expect(await list()).toMatchObject({ total: 2 });
    expect((await device(first)).conflicts).toEqual([]);
    expect((await device(second)).conflicts).toEqual([]);

    // The same address in the same network is reported, and still merges nothing.
    collect(id, [item('b', { networkUid: home.uid, address: '192.0.2.10' })]);
    const third = await register('Unknown box');
    await linkFirst(third);
    expect((await device(third)).conflicts).toContain('address-shared');
    expect((await device(first)).conflicts).toContain('address-shared');
    expect((await device(second)).conflicts).toEqual([]);
    expect(await list()).toMatchObject({ total: 3 });
  });

  it('never links by name, address or hardware address', async () => {
    const id = connection();
    await consent(id);
    const uid = await register('phone', { macs: [PHONE_MAC] });
    const facts = { mac: PHONE_MAC, hostname: 'phone', address: '192.0.2.20' };
    collect(id, [item('first', facts)]);
    expect((await device(uid)).sightings).toEqual([]);
    await linkFirst(uid);
    // A rotated address arrives under a new source id: it waits for a person.
    collect(id, [item('second', { ...facts, mac: 'ea:11:22:33:44:55' })]);
    expect((await device(uid)).sightings).toHaveLength(1);
    expect((await sources()).unlinked).toMatchObject([{ randomized: true, hostname: 'phone' }]);
  });

  it('keeps notes and the earlier interval when the address changes', async () => {
    const home = await network('Home');
    const id = connection();
    await consent(id);
    const uid = await register('Laptop', { notes: 'Borrowed charger' });
    const start = Date.now() - 60_000;
    const at = (address: string) => [item('laptop', { networkUid: home.uid, address })];
    collect(id, at('192.0.2.30'), {}, start);
    await linkFirst(uid);
    collect(id, at('192.0.2.31'), {}, start + 30_000);
    const detail = await device(uid);
    expect(detail.notes).toBe('Borrowed charger');
    expect(detail.sightings).toMatchObject([
      { address: '192.0.2.31', status: 'current', endedAt: null },
      { address: '192.0.2.30', status: 'ended', endedAt: start + 30_000 },
    ]);
    expect(detail.addresses).toEqual([
      { address: '192.0.2.31', network: { uid: home.uid, name: 'Home' }, origin: 'observed' },
    ]);
  });

  it('shows a source address that differs from the recorded one', async () => {
    const home = await network('Home');
    const uid = await register('NAS');
    await lab.send('POST', '/api/inventory/addresses', {
      subnetUid: home.subnet,
      address: '192.0.2.10',
      status: 'reserved',
      assetUid: uid,
    });
    const id = connection();
    await consent(id);
    collect(id, [item('nas', { networkUid: home.uid, address: '192.0.2.99' })]);
    await linkFirst(uid);
    const detail = await device(uid);
    expect(detail.conflicts).toEqual(['address-mismatch']);
    expect(detail.addresses.map((a) => [a.origin, a.address])).toEqual([
      ['typed', '192.0.2.10'],
      ['observed', '192.0.2.99'],
    ]);
  });
});

describe('freshness and state', () => {
  it('turns stale, never offline, when a source stops reporting', async () => {
    const id = connection();
    await consent(id);
    const uid = await register('Sensor');
    const then = Date.now() - 10 * 60_000;
    collect(id, [item('sensor')], {}, then);
    await linkFirst(uid);
    expect(await device(uid)).toMatchObject({
      state: 'stale',
      stateBasis: null,
      lastSeen: { at: then, origin: 'source', name: 'Lab controller' },
      sightings: [{ status: 'expired' }],
    });
    // A batch without the item says nothing about it.
    collect(id, []);
    expect((await device(uid)).state).toBe('stale');
    collect(id, [item('sensor')]);
    expect(await device(uid)).toMatchObject({ state: 'online', stateBasis: 'source' });
    expect((await list('?state=online')).total).toBe(1);
    expect((await list(`?source=${id}`)).total).toBe(1);
  });

  it('does not count a lease as presence, and ignores late and repeated batches', async () => {
    const id = connection();
    await consent(id);
    const uid = await register('Sensor');
    const now = Date.now();
    collect(id, [item('lease', { presence: false })], {}, now);
    await linkFirst(uid);
    // The lease has just arrived, so nothing about it is out of date.
    expect(await device(uid)).toMatchObject({
      state: 'unknown',
      stateBasis: null,
      sightings: [{ status: 'current', presence: false }],
    });
    collect(id, [item('lease', { presence: true })], { observedAt: now }, now);
    collect(id, [item('lease', { presence: true })], { observedAt: now - 1000 }, now);
    expect((await device(uid)).sightings).toMatchObject([{ presence: false }]);
    expect(held()).toBe(1);
  });

  it.each([
    ['consent is withdrawn', async (id: number) => void (await consent(id, false))],
    ['the connection is edited', async (id: number) => resetDeviceSource(lab.sqlite, id)],
  ])('lets no reading decide state or conflicts once %s', async (_, stop) => {
    const home = await network('Home');
    const id = connection();
    await consent(id);
    const uid = await register('Phone');
    const facts = { networkUid: home.uid, address: '192.0.2.40', mac: NAS_MAC };
    collect(id, [item('phone', facts)]);
    await linkFirst(uid);
    const twin = await register('Twin', { macs: [NAS_MAC] });
    const namesake = await register('Namesake');
    await lab.send('POST', '/api/inventory/addresses', {
      subnetUid: home.subnet,
      address: '192.0.2.40',
      status: 'assigned',
      assetUid: namesake,
    });
    expect((await device(twin)).conflicts).toEqual(['mac-shared']);
    expect((await device(uid)).conflicts).toEqual(['address-shared', 'mac-shared']);
    expect((await device(namesake)).conflicts).toEqual(['address-shared']);

    await stop(id);
    expect(await device(uid)).toMatchObject({
      state: 'unknown',
      conflicts: [],
      // What it said stays on the sheet until erased.
      sightings: [{ status: 'paused' }],
    });
    expect((await device(twin)).conflicts).toEqual([]);
    expect((await device(namesake)).conflicts).toEqual([]);
  });

  it('believes neither side when a source and the primary monitor disagree', async () => {
    const id = connection();
    await consent(id);
    const monitorId = lab.service('Ping', 'https://box.example.test');
    const uid = await register('Box');
    await linkServices(uid, [{ monitorId, primary: true }]);
    collect(id, [item('box')]);
    await linkFirst(uid);
    const down = () =>
      new Map([[monitorId, { status: 'unavailable' as const, stale: false, checkedAt: null }]]);
    expect(getDevice(lab.sqlite, down, uid)).toMatchObject({
      state: 'unknown',
      conflicts: ['presence'],
    });
    // Without a source the monitor alone decides.
    await consent(id, false, true);
    expect(getDevice(lab.sqlite, down, uid)).toMatchObject({
      state: 'offline',
      stateBasis: 'monitor',
      conflicts: [],
    });
  });
});

/** What the last collection of a source left beside the consent. */
const report = (
  connectionId: number,
  state: string,
  { observedAt = Date.now(), failure = null as string | null, key = 'point-1' } = {},
) =>
  lab.sqlite
    .prepare('UPDATE inventory_device_sources SET collection = ? WHERE connection_id = ?')
    .run(
      JSON.stringify({
        attemptedAt: Date.now(),
        failure,
        reading: {
          observedAt,
          gaps: [],
          connected: null,
          wired: null,
          wireless: null,
          unattributed: 0,
          accessPoints: [
            {
              id: key,
              name: 'Synthetic point',
              state,
              clients: { '2.4': 0, '5': 0, '6': 0, unknown: 0 },
            },
          ],
        },
      }),
      connectionId,
    );
const firstListed = async () => (await list()).items[0]!;

const identifiedAccessPoint = async () => {
  const source = connection();
  await consent(source);
  report(source, 'connected');
  const uid = await register('Hall AP');
  await lab.send('POST', '/api/inventory/topology/links', {
    fromUid: uid,
    to: { type: 'access-point', connectionId: source, key: 'point-1' },
  });
  return { source, uid };
};

describe('an access point a person identified', () => {
  it('is online or offline as the controller says, with the controller named', async () => {
    const { source, uid } = await identifiedAccessPoint();
    const at = Date.now();
    report(source, 'connected', { observedAt: at });
    expect(await firstListed()).toMatchObject({
      state: 'online',
      stateBasis: 'source',
      accessPoint: { source: { connectionId: source, name: 'Lab controller' }, connected: true },
      lastSeen: { at, origin: 'source', name: 'Lab controller' },
      attention: [],
    });
    expect((await list('?state=online')).counts).toMatchObject({ online: 1, observed: 1 });
    expect((await device(uid)).state).toBe('online');
    const topology = await lab.send<Topology>('GET', '/api/inventory/topology?view=physical');
    expect(topology.nodes.map((node) => node.status)).toEqual(['online']);

    report(source, 'disconnected');
    expect(await firstListed()).toMatchObject({
      state: 'offline',
      stateBasis: 'source',
      accessPoint: { connected: false },
      lastSeen: null,
      attention: ['offline'],
    });
    const page = await list('?attention=1');
    expect(page.total).toBe(1);
    expect(page.counts).toMatchObject({ online: 0, observed: 1, attention: 1 });
    expect(page.attention).toEqual([{ uid, name: 'Hall AP', reasons: ['offline'] }]);
  });

  it.each([
    [
      'the reading is out of date',
      (source: number) => report(source, 'connected', { observedAt: Date.now() - 3_600_000 }),
    ],
    [
      'the last attempt failed',
      (source: number) => report(source, 'disconnected', { failure: 'unavailable' }),
    ],
    [
      'the reading does not list it',
      (source: number) => report(source, 'connected', { key: 'another-point' }),
    ],
    ['the controller cannot tell', (source: number) => report(source, 'heartbeat-missed')],
    ['consent is withdrawn', async (source: number) => void (await consent(source, false))],
  ])('is unknown when %s', async (_, stop) => {
    const { source, uid } = await identifiedAccessPoint();
    await stop(source);
    expect(await firstListed()).toMatchObject({
      state: 'unknown',
      stateBasis: null,
      accessPoint: null,
      conflicts: [],
      attention: [],
    });
    expect((await list()).counts).toMatchObject({ online: 0, observed: 0, attention: 0 });
    expect((await device(uid)).state).toBe('unknown');
  });

  it('says nothing once the identification is ended', async () => {
    await identifiedAccessPoint();
    const { id } = lab.sqlite.prepare('SELECT id FROM inventory_topology_links').get()!;
    await lab.send('POST', `/api/inventory/topology/links/${Number(id)}/end`);
    expect(await firstListed()).toMatchObject({ state: 'unknown', accessPoint: null });
  });

  it('concludes nothing when the controller and the check disagree', async () => {
    const { source, uid } = await identifiedAccessPoint();
    const monitorId = lab.service('Ping', 'https://point.example.test');
    await linkServices(uid, [{ monitorId, primary: true }]);
    const check = (status: 'available' | 'unavailable') => () =>
      new Map([[monitorId, { status, stale: false, checkedAt: null }]]);
    expect(getDevice(lab.sqlite, check('unavailable'), uid)).toMatchObject({
      state: 'unknown',
      conflicts: ['presence'],
    });
    report(source, 'disconnected');
    expect(getDevice(lab.sqlite, check('available'), uid)).toMatchObject({
      state: 'unknown',
      stateBasis: null,
      conflicts: ['access-point-disagrees'],
    });
    expect(getDevice(lab.sqlite, check('unavailable'), uid)).toMatchObject({
      state: 'offline',
      stateBasis: 'source',
      conflicts: [],
    });
    // A failed reading leaves the check to speak alone, as for any other device.
    report(source, 'disconnected', { failure: 'unavailable' });
    expect(getDevice(lab.sqlite, check('available'), uid)).toMatchObject({
      state: 'online',
      stateBasis: 'monitor',
      accessPoint: null,
    });
  });
});

describe('what a record says it is', () => {
  it('comes from a category somebody chose, never from the default one or the name', async () => {
    await register('NAS server phone');
    await register('Box', { categoryUid: 'category-nas', linkType: 'wired' });
    expect((await list()).items.map((found) => [found.name, found.deviceType])).toEqual([
      ['Box', 'nas'],
      ['NAS server phone', null],
    ]);
  });

  it('is an access point once a person says so, whether or not the controller answers', async () => {
    const { source, uid } = await identifiedAccessPoint();
    report(source, 'connected', { failure: 'unavailable' });
    expect((await device(uid)).deviceType).toBe('access-point');
    const topology = await lab.send<Topology>('GET', '/api/inventory/topology?view=physical');
    expect(topology.nodes).toMatchObject([{ deviceType: 'access-point', linkType: 'unknown' }]);
    const { id } = lab.sqlite.prepare('SELECT id FROM inventory_topology_links').get()!;
    await lab.send('POST', `/api/inventory/topology/links/${Number(id)}/end`);
    expect((await device(uid)).deviceType).toBeNull();
  });

  it('is what the person stated, over the category, until they clear it', async () => {
    const uid = await register('Box', { categoryUid: 'category-nas', deviceType: 'camera' });
    expect((await device(uid)).statedType).toBe('camera');
    expect((await list()).items[0]!.deviceType).toBe('camera');
    const body = async (more: object) => ({
      name: 'Box',
      version: (await device(uid)).version,
      ...more,
    });
    const save = async (more: object) =>
      lab.send('PUT', `/api/inventory/network-devices/${uid}`, await body(more));
    // Left out of a change, it stays as it is.
    await save({ tags: ['lab'] });
    expect((await device(uid)).statedType).toBe('camera');
    await save({ deviceType: null });
    expect(await device(uid)).toMatchObject({ statedType: null, deviceType: 'nas' });
    expect(
      (
        await lab.call(
          'PUT',
          `/api/inventory/network-devices/${uid}`,
          await body({ deviceType: 'fridge' }),
        )
      ).statusCode,
    ).toBe(400);
  });
});

describe('consent and history', () => {
  it('stores nothing without consent and refuses it where nothing can be collected', async () => {
    const id = connection();
    const other = connection('Speed', 'speedtest-tracker');
    expect(collect(id, [item('a')])).toEqual({ status: 'disabled' });
    expect((await consent(other)).statusCode).toBe(400);
    expect((await consent(999)).statusCode).toBe(404);
    expect((await sources()).sources).toMatchObject([
      { connectionId: id, collects: true, individual: false, records: 0 },
    ]);
    expect(held()).toBe(0);
  });

  it('refuses a malformed, duplicated or future batch whole', () => {
    const id = connection();
    const now = Date.now();
    for (const [items, more] of [
      [[item('a'), item('a')], {}],
      [[item('a')], { observedAt: now + 600_000 }],
      [[{ ...item('a'), surprise: true } as Item], {}],
    ] as const)
      expect(collect(id, [...items], more, now)).toEqual({ status: 'invalid' });
  });

  it('erases personal history on demand and keeps records and services', async () => {
    const id = connection();
    await consent(id);
    const monitorId = lab.service('Files', 'https://files.example.test');
    const uid = await register('Box');
    await linkServices(uid, [{ monitorId, primary: true }]);
    collect(id, [item('box', { mac: NAS_MAC }), item('visitor', { hostname: 'guest-phone' })]);
    await linkFirst(uid);
    await consent(id, false);
    // Kept until erased, but no longer current and nothing new can be linked.
    expect((await device(uid)).sightings).toMatchObject([{ status: 'paused' }]);
    expect((await sources()).unlinked).toEqual([]);
    expect(collect(id, [item('box')])).toEqual({ status: 'disabled' });
    await consent(id, false, true);
    expect(held()).toBe(0);
    expect(held('inventory_assets')).toBe(1);
    expect(held('services')).toBe(1);
  });

  it('erases one device, and unlinking ends the interval instead of rewriting it', async () => {
    const id = connection();
    await consent(id);
    const uid = await register('Box');
    collect(id, [item('box')]);
    const { id: sighting } = await linkFirst(uid);
    await lab.send('POST', `/api/inventory/network-devices/${uid}/sightings/${sighting}/unlink`);
    expect((await device(uid)).sightings).toMatchObject([{ status: 'ended' }]);
    expect((await sources()).unlinked).toHaveLength(1);
    await lab.send('DELETE', `/api/inventory/network-devices/${uid}/sightings`);
    expect((await device(uid)).sightings).toEqual([]);
    expect((await sources()).unlinked).toHaveLength(1);
  });

  it('unlinks the readings of an archived device, so none is kept out of reach', async () => {
    const id = connection();
    await consent(id);
    const uid = await register('Laptop', { tags: ['desk'] });
    const laptop = item('laptop', {
      hostname: 'laptop',
      linkType: 'wifi',
      accessPointKey: 'ap-1',
    });
    collect(id, [laptop], {}, Date.now() - 1000);
    await linkFirst(uid);
    expect(await lab.send('GET', `/api/inventory/assets/${uid}/retirement`)).toMatchObject({
      sourceReadings: 1,
    });

    await archive(uid);
    // Still read, and now in the waiting list, where a person can link or drop it.
    collect(id, [laptop]);
    expect((await sources()).unlinked).toMatchObject([{ hostname: 'laptop', status: 'current' }]);
    expect(
      lab.sqlite
        .prepare('SELECT asset_id FROM inventory_device_sightings WHERE ended_at IS NULL')
        .all(),
    ).toEqual([{ asset_id: null }]);
    const topology = await lab.send<Topology>('GET', '/api/inventory/topology?view=physical');
    expect(topology.nodes.map((node) => node.name)).not.toContain('Laptop');

    await restore(uid);
    // The record, its profile and the ended interval are back; the link is the person's to redo.
    expect(await device(uid)).toMatchObject({
      tags: ['desk'],
      sightings: [{ hostname: 'laptop', status: 'ended' }],
    });
    await linkFirst(uid);
    expect((await device(uid)).sightings.map((sighting) => sighting.status)).toContain('current');
  });

  it('keeps an archived host on a device that already had it, and lets nobody choose it', async () => {
    const host = await register('Host');
    const guest = await register('Guest', { hostUid: host });
    const other = await register('Other');
    await archive(host);
    const edit = async (uid: string, name: string) =>
      lab.call('PUT', `/api/inventory/network-devices/${uid}`, {
        name,
        hostUid: host,
        version: (await device(uid)).version,
      });

    expect((await edit(guest, 'Renamed guest')).statusCode).toBe(200);
    expect(await device(guest)).toMatchObject({ name: 'Renamed guest', host: { uid: host } });
    expect((await edit(other, 'Other')).json()).toMatchObject({ code: 'inventory-archived' });
  });

  it('says which choices are already devices', async () => {
    await lab.asset('Office NAS', 'category-nas');
    await register('Box');
    const { assets } = await lab.send<{ assets: { name: string; device: boolean }[] }>(
      'GET',
      '/api/inventory/choices',
    );
    expect(assets.map((asset) => [asset.name, asset.device])).toEqual([
      ['Box', true],
      ['Office NAS', false],
    ]);
  });

  it('drops old history and unseen visitors, and keeps the last reading of a device', async () => {
    const id = connection();
    await consent(id);
    const uid = await register('Box');
    const old = Date.now() - DEVICE_LIMITS.historyMs - 60_000;
    collect(id, [item('box', { address: '192.0.2.1' })], {}, old - 1000);
    // Linked straight away: reading the waiting list would already have dropped so old an item.
    const { id: sighting } = lab.sqlite.prepare('SELECT id FROM inventory_device_sightings').get()!;
    await lab.send(
      'POST',
      `/api/inventory/network-devices/${uid}/sightings/${Number(sighting)}/link`,
    );
    collect(id, [item('box', { address: '192.0.2.2' }), item('visitor')], {}, old);
    expect(held()).toBe(3);
    await sources();
    expect((await device(uid)).sightings).toMatchObject([{ address: '192.0.2.2' }]);
    expect(held()).toBe(1);
  });

  it('puts an unlinked reading back in the queue, however old it is', async () => {
    const id = connection();
    await consent(id);
    const wrong = await register('Wrong');
    const right = await register('Right');
    const then = Date.now() - 3 * DEVICE_LIMITS.historyMs;
    collect(id, [item('laptop', { hostname: 'laptop' })], {}, then);
    // Linked directly: reading the waiting list would already have dropped so old an item.
    const { id: sighting } = lab.sqlite.prepare('SELECT id FROM inventory_device_sightings').get()!;
    await lab.send('POST', sightingPath(wrong, Number(sighting), 'link'));
    await lab.send('POST', sightingPath(wrong, Number(sighting), 'unlink'));

    const [waiting] = (await sources()).unlinked;
    // Still the old observation: unlinking is not a new one.
    expect(waiting).toMatchObject({ hostname: 'laptop', lastSeenAt: then, status: 'expired' });
    await lab.send('POST', sightingPath(right, waiting!.id, 'link'));
    expect((await device(right)).sightings).toMatchObject([
      { firstSeenAt: then, lastSeenAt: then },
    ]);

    // Left unjudged, it goes a full retention after it was unlinked.
    await lab.send('POST', sightingPath(right, waiting!.id, 'unlink'));
    purgeSightings(lab.sqlite, Date.now() + DEVICE_LIMITS.historyMs - 60_000);
    expect((await sources()).unlinked).toHaveLength(1);
    purgeSightings(lab.sqlite, Date.now() + DEVICE_LIMITS.historyMs + 60_000);
    expect(held()).toBe(0);
  });

  it('asks again after the connection changes or the database is restored', async () => {
    const id = connection();
    await consent(id);
    const uid = await register('Box');
    collect(id, [item('box')]);
    await linkFirst(uid);
    resetDeviceSource(lab.sqlite, id);
    expect((await device(uid)).sightings).toMatchObject([{ status: 'paused' }]);
    await consent(id);
    // The old generation is refused, and the same id is a stranger in the new one.
    expect(collect(id, [item('box')])).toEqual({ status: 'disabled' });
    collect(id, [item('box')], { generation: 2 });
    expect((await device(uid)).sightings).toMatchObject([{ status: 'ended' }]);
    expect((await sources()).unlinked).toHaveLength(1);
    withdrawAllConsent(lab.sqlite);
    expect((await sources()).sources).toMatchObject([{ individual: false }]);
  });

  it('removes what was collected with the connection', async () => {
    const id = connection();
    await consent(id);
    const uid = await register('Box');
    collect(id, [item('box')]);
    await linkFirst(uid);
    lab.sqlite.prepare('DELETE FROM integration_instances WHERE id = ?').run(id);
    expect(held()).toBe(0);
    expect(held('inventory_device_sources')).toBe(0);
    expect(await device(uid)).toMatchObject({ name: 'Box', sightings: [] });
  });
});

describe('privacy', () => {
  it('keeps registered devices from agents, and identifiers from the audit', async () => {
    const visible = await lab.asset('Office NAS');
    await lab.send('POST', `/api/inventory/network-devices/${visible.uid}`, { macs: [NAS_MAC] });
    const hidden = await register('Somebody phone', { macs: [PHONE_MAC] });
    const created = await lab.send<{ token: string }>('POST', '/api/agents', {
      name: 'bot',
      scopes: ['inventory:read', 'inventory:propose'],
    });
    const client = new Client({ name: 'test', version: '1' });
    const server = createMcp(lab.sqlite, { token: created.token });
    const [a, b] = InMemoryTransport.createLinkedPair();
    await Promise.all([client.connect(a), server.connect(b)]);
    const call = async (name: string, args: Record<string, unknown> = {}) => {
      const answer = await client.callTool({ name, arguments: args });
      return (answer.content as { text: string }[])[0]!.text;
    };
    const listed = await call('list_inventory');
    expect(listed).toContain('Office NAS');
    expect(listed).not.toContain('Somebody');
    expect(listed).not.toContain(NAS_MAC);
    for (const answer of [
      await call('get_inventory_item', { ref: hidden }),
      await call('propose_inventory_change', {
        op: 'update',
        assetUid: hidden,
        record: { name: 'x' },
      }),
    ]) {
      expect(answer).toContain('inventory-not-found');
      expect(answer).not.toContain('Somebody');
    }
    await client.close();
    await server.close();
    const audit = JSON.stringify(lab.sqlite.prepare('SELECT * FROM audit_events').all());
    expect(audit).toContain('inventory-device');
    expect(audit).not.toContain(PHONE_MAC);
    expect(audit).not.toContain('Somebody');
  });

  it('is for signed-in people only', async () => {
    for (const url of ['/api/inventory/network-devices', '/api/inventory/network-sources'])
      expect((await lab.app.inject({ method: 'GET', url })).statusCode).toBe(401);
  });
});

describe('portable file', () => {
  it('carries typed profiles only, and imports them into an empty installation', async () => {
    const id = connection();
    await consent(id);
    const host = await lab.asset('Host', 'category-server');
    const uid = await register('Box', { tags: ['lab'], macs: [NAS_MAC], hostUid: host.uid });
    collect(id, [item('box', { mac: PHONE_MAC, hostname: 'collected-name' })]);
    await linkFirst(uid);
    const exported = await lab.call('GET', '/api/config/export?format=json&inventory=true');
    const file = JSON.parse(exported.body);
    expect(file.version).toBe(14);
    expect(file.inventory.devices).toEqual([
      {
        assetUid: uid,
        standalone: true,
        icon: '',
        tags: ['lab'],
        linkType: 'unknown',
        macs: [NAS_MAC],
        hostUid: host.uid,
      },
    ]);
    expect(exported.body).not.toContain(PHONE_MAC);
    expect(exported.body).not.toContain('collected-name');

    const target = await inventoryApp();
    try {
      await target.send('POST', '/api/config/import/apply', { content: exported.body });
      expect(await target.send('GET', `/api/inventory/network-devices/${uid}`)).toMatchObject({
        standalone: true,
        host: { uid: host.uid },
        sightings: [],
      });
      expect(
        target.sqlite.prepare('SELECT count(*) AS n FROM inventory_device_sources').get(),
      ).toEqual({ n: 0 });
    } finally {
      await target.close();
    }
  });

  it('says which network data a record that is already here did not receive', async () => {
    const nas = await lab.asset('Office NAS', 'category-nas');
    const host = await lab.asset('Host', 'category-server');
    const profile = { tags: ['lab'], macs: [NAS_MAC], hostUid: host.uid };
    await lab.send('POST', `/api/inventory/network-devices/${nas.uid}`, profile);
    const content = (await lab.call('GET', '/api/config/export?format=json&inventory=true')).body;
    const skipped = async (path: 'preview' | 'apply', body: object = {}) =>
      (
        await lab.send<ImportPreview>('POST', `/api/config/import/${path}`, { content, ...body })
      ).plan.inventory!.notices.filter((entry) => entry.code === 'network-profile-skipped');

    // The same profile is already here: nothing is lost, so nothing is said.
    expect(await skipped('preview')).toEqual([]);

    const notice = { code: 'network-profile-skipped', name: 'Office NAS' };
    await lab.send('DELETE', `/api/inventory/network-devices/${nas.uid}`);
    expect(await skipped('preview')).toEqual([notice]);
    expect(await skipped('apply')).toEqual([notice]);
    expect((await list()).registered).toBe(0);

    await lab.send('POST', `/api/inventory/network-devices/${nas.uid}`, {
      ...profile,
      macs: [PHONE_MAC],
    });
    expect(await skipped('preview')).toEqual([notice]);
    // A copy receives the file's profile, so there is nothing to report.
    expect(await skipped('apply', { copyInventory: [nas.uid] })).toEqual([]);
  });

  it('carries the stated type, and a file without one keeps what is here', async () => {
    const uid = await register('Box');
    const read = async () =>
      (await lab.call('GET', '/api/config/export?format=json&inventory=true')).body;
    const without = await read();
    expect(JSON.parse(without).inventory.devices[0]).not.toHaveProperty('deviceType');
    const { version } = await device(uid);
    await lab.send('PUT', `/api/inventory/network-devices/${uid}`, {
      name: 'Box',
      version,
      deviceType: 'tv',
    });
    const content = await read();
    // Older releases are told the file is newer than they are, not that it is broken.
    expect(JSON.parse(content)).toMatchObject({
      version: 16,
      inventory: { devices: [{ deviceType: 'tv' }] },
    });

    const target = await inventoryApp();
    try {
      await target.send('POST', '/api/config/import/apply', { content });
      const sheet = () => target.send('GET', `/api/inventory/network-devices/${uid}`);
      expect(await sheet()).toMatchObject({ statedType: 'tv' });
      // An older file says nothing about it, which is not the same as saying there is none.
      const preview = await target.send<ImportPreview>('POST', '/api/config/import/preview', {
        content: without,
      });
      expect(preview.plan.inventory!.notices).toEqual([]);
      await target.send('POST', '/api/config/import/apply', { content: without });
      expect(await sheet()).toMatchObject({ statedType: 'tv' });
    } finally {
      await target.close();
    }
  });
});
