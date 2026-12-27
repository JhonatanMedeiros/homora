/** The three topology views through the API, fed by synthetic sources. No network is touched. */
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ImportPreview, Topology, TopologyLink } from '@homora/contracts';
import { TOPOLOGY_LIMITS, type TopologyView } from '@homora/shared';
import { inventoryApp, type InventoryApp } from '../../../test-support/inventory-app.js';
import { createMcp } from '../../agents/mcp/index.js';
import { recordSightings, type SightingBatch } from '../devices/index.js';
import { endAccessPointLinks } from './links.js';

const SYNTHETIC = 'synthetic-controller';
const options = { collectsDevices: (type: string) => type === SYNTHETIC };

let lab: InventoryApp;
beforeEach(async () => {
  lab = await inventoryApp(':memory:', options);
});
afterEach(() => lab.close());

const connection = (name: string) =>
  Number(
    lab.sqlite
      .prepare('INSERT INTO integration_instances(type, name) VALUES (?, ?) RETURNING id')
      .get(SYNTHETIC, name)!.id,
  );
const consent = (id: number, individual = true) =>
  lab.call('PUT', `/api/inventory/network-sources/${id}`, { individual, erase: false });
const register = async (name: string, more: object = {}) =>
  (
    await lab.send<{ uid: string }>('POST', '/api/inventory/network-devices', {
      name,
      categoryUid: 'category-network',
      ...more,
    })
  ).uid;
const uidOf = (table: string, name: string) =>
  String(lab.sqlite.prepare(`SELECT uid FROM ${table} WHERE name = ?`).get(name)!.uid);
const addressPlan = async (name: string, cidr = '192.0.2.0/24', tag?: number) => {
  await lab.send('POST', '/api/inventory/networks', { name });
  const network = uidOf('inventory_networks', name);
  let vlanUid: string | null = null;
  if (tag !== undefined) {
    await lab.send('POST', `/api/inventory/networks/${network}/vlans`, {
      tag,
      name: `${name} VLAN`,
    });
    vlanUid = uidOf('inventory_vlans', `${name} VLAN`);
  }
  await lab.send('POST', `/api/inventory/networks/${network}/subnets`, {
    name: `${name} LAN`,
    cidr,
    vlanUid,
  });
  return { network, subnet: uidOf('inventory_subnets', `${name} LAN`), vlan: vlanUid };
};

type Item = SightingBatch['sightings'][number];
const wifi = (externalId: string, accessPointKey: string, more: Partial<Item> = {}): Item => ({
  externalId,
  presence: true,
  linkType: 'wifi',
  accessPointKey,
  accessPointName: `AP ${accessPointKey}`,
  band: '5',
  ...more,
});
const collect = (connectionId: number, items: Item[], now = Date.now()) =>
  recordSightings(
    lab.sqlite,
    { connectionId, generation: 1, observedAt: now, intervalSeconds: 60, sightings: items },
    now,
  );
/** Gives the newest unclaimed sighting of a source to a record. */
const claim = async (uid: string, externalId: string, connectionId: number) => {
  const { id } = lab.sqlite
    .prepare(
      'SELECT id FROM inventory_device_sightings WHERE external_id = ? AND connection_id = ? ORDER BY id DESC',
    )
    .get(externalId, connectionId)!;
  await lab.send('POST', `/api/inventory/network-devices/${uid}/sightings/${Number(id)}/link`);
};

const view = (name: TopologyView) =>
  lab.send<Topology>('GET', `/api/inventory/topology?view=${name}`);
const addLink = (fromUid: string, to: object, label = '') =>
  lab.call('POST', '/api/inventory/topology/links', { fromUid, to, label });
const cable = (fromUid: string, uid: string) =>
  addLink(fromUid, { type: 'device', uid, medium: 'cable' });
const named = (topology: Topology, id: string) =>
  topology.nodes.find((node) => node.id === id)!.name;
const nodeNamed = (topology: Topology, name: string) =>
  topology.nodes.find((node) => node.name === name)!;
const sentence = (topology: Topology, link: TopologyLink) =>
  `${named(topology, link.from)} ${link.kind} ${named(topology, link.to)}`;
const sentences = (topology: Topology) =>
  topology.links.map((link) => sentence(topology, link)).sort();

describe('without any source or integration', () => {
  it('starts empty and needs a session', async () => {
    expect(await view('physical')).toMatchObject({ nodes: [], links: [], sources: [] });
    const anonymous = await lab.app.inject({
      method: 'GET',
      url: '/api/inventory/topology?view=physical',
    });
    expect(anonymous.statusCode).toBe(401);
    expect((await lab.call('GET', '/api/inventory/topology?view=past')).statusCode).toBe(400);
    // There is no way to ask what it looked like before.
    expect((await lab.call('GET', '/api/inventory/topology?view=physical&at=1')).statusCode).toBe(
      400,
    );
  });

  it('keeps orphans, records manual links with an interval and lists ended ones', async () => {
    const router = await register('Router');
    const desk = await register('Desk');
    await register('Orphan');
    const before = Date.now();
    expect((await cable(desk, router)).statusCode).toBe(201);
    const first = await view('physical');
    expect(sentences(first)).toEqual(['Desk cable Router']);
    expect(first.nodes.map((node) => node.name)).toEqual(['Desk', 'Orphan', 'Router']);
    const [link] = first.links;
    expect(link).toMatchObject({
      origin: 'manual-link',
      confirmation: 'confirmed',
      stale: false,
      conflicts: [],
    });
    expect(link!.since).toBeGreaterThanOrEqual(before);

    // The same two records the other way round are the same link.
    expect((await cable(router, desk)).statusCode).toBe(409);
    expect((await cable(desk, desk)).statusCode).toBe(400);
    expect((await cable(desk, 'missing')).statusCode).toBe(404);

    const end = `/api/inventory/topology/links/${link!.linkId}/end`;
    expect((await lab.call('POST', end)).statusCode).toBe(200);
    expect((await lab.call('POST', end)).statusCode).toBe(409);
    const ended = await view('physical');
    expect(ended.links).toEqual([]);
    expect(ended.ended).toMatchObject([
      { fromName: 'Desk', toName: 'Router', kind: 'cable', since: link!.since },
    ]);

    // A new link starts its own interval and leaves the closed one as it was.
    await cable(desk, router);
    const again = await view('physical');
    expect(again.ended).toEqual(ended.ended);
    expect(again.links[0]!.since).toBeGreaterThanOrEqual(ended.ended[0]!.until);

    await lab.send('DELETE', `/api/inventory/topology/links/${again.links[0]!.linkId}`);
    await lab.send('DELETE', `/api/inventory/topology/links/${link!.linkId}`);
    expect(await view('physical')).toMatchObject({ links: [], ended: [] });
  });

  it('draws where the internet enters only once a person says so, and lets them take it back', async () => {
    const router = await register('Router');
    const desk = await register('Desk');
    await cable(desk, router);
    const before = await view('physical');
    expect(before.nodes.map((node) => node.kind)).toEqual(['device', 'device']);

    expect((await addLink(router, { type: 'internet' }, 'ONT port')).statusCode).toBe(201);
    expect((await addLink(router, { type: 'internet' })).statusCode).toBe(409);
    expect((await addLink('missing', { type: 'internet' })).statusCode).toBe(404);
    expect((await addLink(router, { type: 'internet', uid: desk })).statusCode).toBe(400);
    const linked = await view('physical');
    expect(linked.nodes.find((node) => node.kind === 'internet')).toMatchObject({
      name: 'Internet',
      uid: null,
      // What the references answer is not a state of this node.
      status: null,
    });
    const link = linked.links.find((item) => item.kind === 'internet')!;
    expect(sentence(linked, link)).toBe('Router internet Internet');
    expect(link).toMatchObject({
      origin: 'manual-link',
      confirmation: 'confirmed',
      label: 'ONT port',
    });
    // The other views are about segments and services.
    expect(JSON.stringify(await view('logical'))).not.toContain('"internet"');
    expect(JSON.stringify(await view('services'))).not.toContain('"internet"');

    // A second line in, on another record, is as much the person's to say.
    expect((await addLink(desk, { type: 'internet' })).statusCode).toBe(201);
    expect((await view('physical')).links.filter((item) => item.kind === 'internet')).toHaveLength(
      2,
    );

    await lab.send('POST', `/api/inventory/topology/links/${link.linkId}/end`);
    const ended = await view('physical');
    expect(ended.ended).toMatchObject([
      { fromName: 'Router', toName: 'Internet', kind: 'internet', label: 'ONT port' },
    ]);
    await lab.send('DELETE', `/api/inventory/topology/links/${link.linkId}`);
    expect((await view('physical')).ended).toEqual([]);
  });

  it('ends the internet entry with its record', async () => {
    const router = await register('Router');
    await addLink(router, { type: 'internet' });
    const impact = await lab.send<{ topologyLinks: number }>(
      'GET',
      `/api/inventory/assets/${router}/deletion`,
    );
    expect(impact.topologyLinks).toBe(1);
    await lab.send('DELETE', `/api/inventory/network-devices/${router}`);
    expect(await view('physical')).toMatchObject({ nodes: [], links: [], ended: [] });
  });

  it('shows cable rings as they are and reports hosting loops without hanging', async () => {
    const [a, b, c] = [await register('A'), await register('B'), await register('C')];
    await cable(a, b);
    await cable(b, c);
    await cable(c, a);
    let physical = await view('physical');
    expect(physical.links.map((link) => link.conflicts)).toEqual([[], [], []]);

    // A device cannot be made to run on what runs on it, but a manual link can close that loop.
    const x = await register('X');
    const y = await register('Y', { hostUid: x });
    await addLink(x, { type: 'device', uid: y, medium: 'virtual' });
    physical = await view('physical');
    const loops = physical.links.filter((link) => link.kind !== 'cable');
    expect(loops.map((link) => sentence(physical, link)).sort()).toEqual([
      'X virtual Y',
      'Y runs-on X',
    ]);
    expect(loops.every((link) => link.conflicts.includes('loop'))).toBe(true);
  });

  it('places records in segments from the address plan and manual membership', async () => {
    const plan = await addressPlan('Home', '192.0.2.0/24', 10);
    const nas = await register('NAS');
    const phone = await register('Phone');
    await register('Loose');
    await lab.send('POST', '/api/inventory/addresses', {
      subnetUid: plan.subnet,
      address: '192.0.2.10',
      assetUid: nas,
      status: 'assigned',
    });
    expect((await addLink(phone, { type: 'vlan', uid: plan.vlan! })).statusCode).toBe(201);
    expect((await addLink(phone, { type: 'vlan', uid: plan.vlan! })).statusCode).toBe(409);
    const logical = await view('logical');
    expect(sentences(logical)).toEqual([
      'Home LAN part-of Home VLAN',
      'NAS address Home LAN',
      'Phone member Home VLAN',
    ]);
    expect(nodeNamed(logical, 'Home LAN').detail).toBe('192.0.2.0/24 · Home');
    expect(nodeNamed(logical, 'Home VLAN').detail).toBe('VLAN 10 · Home');
    expect(nodeNamed(logical, 'Loose').kind).toBe('device');
    // A segment link belongs to the logical view only.
    expect((await view('physical')).links).toEqual([]);
  });

  it('draws services from dependencies and monitor links, without Proxmox or Docker', async () => {
    const dns = lab.service('DNS', 'https://dns.example.test');
    const media = lab.service('Media', 'https://media.example.test');
    lab.service('Lonely', 'https://lonely.example.test');
    await lab.send('POST', `/api/services/${media}/dependencies`, { dependsOnId: dns });
    const nas = await lab.asset('NAS');
    await lab.send('PUT', `/api/inventory/assets/${nas.uid}/monitors`, {
      version: nas.version,
      links: [{ monitorId: media, primary: true }],
    });
    let services = await view('services');
    expect(sentences(services)).toEqual(['Media depends-on DNS', 'NAS linked-service Media']);
    expect(nodeNamed(services, 'Lonely').serviceId).not.toBeNull();
    expect(nodeNamed(services, 'NAS').kind).toBe('equipment');
    expect(services.sources).toEqual([]);

    // A cycle the API would refuse, as an edited database could hold one.
    lab.sqlite
      .prepare(
        'INSERT INTO service_dependencies(service_id,depends_on_id,created_at) VALUES(?,?,1)',
      )
      .run(dns, media);
    services = await view('services');
    expect(
      services.links.filter((link) => link.kind === 'depends-on').map((link) => link.conflicts),
    ).toEqual([['loop'], ['loop']]);
  });

  it('stays complete with a large network', async () => {
    const hub = await register('Hub');
    const hubId = Number(
      lab.sqlite.prepare('SELECT id FROM inventory_assets WHERE uid = ?').get(hub)!.id,
    );
    const asset = lab.sqlite.prepare(
      `INSERT INTO inventory_assets(uid,kind,category_id,name,created_at,updated_at)
       SELECT ?, 'equipment', category_id, ?, 1, 1 FROM inventory_assets WHERE id = ? RETURNING id`,
    );
    const profile = lab.sqlite.prepare(
      `INSERT INTO inventory_devices(asset_id,origin,host_id,created_at,updated_at)
       VALUES (?, 'device', ?, 1, 1)`,
    );
    for (let index = 0; index < 1500; index++)
      profile.run(asset.get(`bulk-${index}`, `Node ${index}`, hubId)!.id, hubId);
    const physical = await view('physical');
    expect(physical.nodes).toHaveLength(1501);
    expect(physical.links).toHaveLength(1500);
  });

  it('keeps a bounded number of ended links', async () => {
    const a = await register('A');
    const b = await register('B');
    const ids = lab.sqlite.prepare('SELECT id FROM inventory_assets ORDER BY id').all();
    const insert = lab.sqlite.prepare(
      `INSERT INTO inventory_topology_links(asset_id,peer_asset_id,medium,created_at,ended_at)
       VALUES (?, ?, 'cable', 1, ?)`,
    );
    for (let index = 0; index < TOPOLOGY_LIMITS.endedKept; index++)
      insert.run(ids[0]!.id, ids[1]!.id, 2 + index);
    const { id } = (await cable(a, b)).json() as { id: number };
    await lab.send('POST', `/api/inventory/topology/links/${id}/end`);
    const { n, oldest } = lab.sqlite
      .prepare('SELECT count(*) AS n, min(ended_at) AS oldest FROM inventory_topology_links')
      .get()!;
    expect([Number(n), Number(oldest)]).toEqual([TOPOLOGY_LIMITS.endedKept, 3]);
    expect((await view('physical')).ended).toHaveLength(TOPOLOGY_LIMITS.endedShown);
  });

  it('takes the links with a deleted record and says so first', async () => {
    const a = await register('A');
    const b = await register('B');
    await cable(a, b);
    const impact = await lab.send<{ topologyLinks: number; fingerprint: string }>(
      'GET',
      `/api/inventory/assets/${b}/deletion`,
    );
    expect(impact.topologyLinks).toBe(1);
    await lab.send('DELETE', `/api/inventory/network-devices/${b}`);
    expect(await view('physical')).toMatchObject({ links: [], ended: [] });
  });
});

describe('with sources', () => {
  it('reports a wireless link as observed, with what the source dates, and lets it expire', async () => {
    const source = connection('Controller');
    await consent(source);
    const phone = await register('Phone');
    const seen = Date.now() - 10_000;
    collect(source, [wifi('phone', 'ap-1'), wifi('stranger', 'ap-1')], seen);
    await claim(phone, 'phone', source);
    let physical = await view('physical');
    expect(sentences(physical)).toEqual(['Phone wireless AP ap-1']);
    expect(physical.links[0]).toMatchObject({
      origin: 'source',
      confirmation: 'observed',
      since: null,
      reportedSince: seen,
      stale: false,
      band: '5',
      source: { name: 'Controller' },
    });
    // The unclaimed client is counted on the access point, never named.
    expect(nodeNamed(physical, 'AP ap-1')).toMatchObject({ kind: 'access-point', unregistered: 1 });
    expect(JSON.stringify(physical)).not.toContain('stranger');

    lab.sqlite.prepare('UPDATE inventory_device_sightings SET valid_until = 1').run();
    physical = await view('physical');
    expect(physical.links[0]).toMatchObject({ stale: true, seenAt: seen });
    expect(nodeNamed(physical, 'AP ap-1').unregistered).toBe(0);

    await consent(source, false);
    physical = await view('physical');
    expect(physical.links).toEqual([]);
    expect(physical.sources).toMatchObject([{ state: 'off' }]);
  });

  it('keeps both answers when sources disagree, and when a person says otherwise', async () => {
    const first = connection('One');
    const second = connection('Two');
    await consent(first);
    await consent(second);
    const laptop = await register('Laptop');
    collect(first, [wifi('laptop', 'ap-1')]);
    collect(second, [wifi('laptop', 'ap-2')]);
    await claim(laptop, 'laptop', first);
    await claim(laptop, 'laptop', second);
    let physical = await view('physical');
    expect(physical.links).toHaveLength(2);
    expect(physical.links.map((link) => link.conflicts)).toEqual([
      ['sources-disagree'],
      ['sources-disagree'],
    ]);
    await consent(second, false);

    // A person says which record each access point is, and records another one for the laptop.
    const office = await register('Office AP');
    const hall = await register('Hall AP');
    const identify = (uid: string, connectionId: number, key: string) =>
      addLink(uid, { type: 'access-point', connectionId, key });
    expect((await identify(office, first, 'ap-9')).statusCode).toBe(400);
    expect((await identify(office, first, 'ap-1')).statusCode).toBe(201);
    expect((await identify(hall, first, 'ap-1')).statusCode).toBe(409);
    await addLink(laptop, { type: 'device', uid: hall, medium: 'wireless' });
    physical = await view('physical');
    expect(sentences(physical)).toEqual(['Laptop wireless Hall AP', 'Laptop wireless Office AP']);
    expect(nodeNamed(physical, 'Office AP')).toMatchObject({
      kind: 'device',
      accessPoints: [{ key: 'ap-1', name: 'AP ap-1' }],
    });
    // The hall one is a record no source reports, so the two cannot be compared.
    expect(physical.links.map((link) => link.conflicts)).toEqual([[], []]);

    collect(first, [wifi('laptop', 'ap-1'), wifi('other', 'ap-2')], Date.now() + 1);
    await identify(hall, first, 'ap-2');
    physical = await view('physical');
    expect(physical.links.map((link) => link.conflicts)).toEqual([
      ['differs-from-record'],
      ['differs-from-record'],
    ]);

    // An edited connection may be somewhere else now: which record is which ends there.
    endAccessPointLinks(lab.sqlite, first);
    physical = await view('physical');
    expect(nodeNamed(physical, 'Office AP').accessPoints).toEqual([]);
  });

  it('derives a segment from a reported address without calling it confirmed', async () => {
    const home = await addressPlan('Home');
    const source = connection('Controller');
    await consent(source);
    const tv = await register('TV');
    collect(source, [{ externalId: 'tv', presence: true, address: '192.0.2.20' }]);
    await claim(tv, 'tv', source);
    let logical = await view('logical');
    expect(sentences(logical)).toEqual(['TV address Home LAN']);
    expect(logical.links[0]).toMatchObject({
      origin: 'source',
      confirmation: 'derived',
      label: '192.0.2.20',
    });

    // The plan says it is somewhere else in the same network.
    await lab.send('POST', `/api/inventory/networks/${home.network}/subnets`, {
      name: 'Guest LAN',
      cidr: '198.51.100.0/24',
    });
    await lab.send('POST', '/api/inventory/addresses', {
      subnetUid: uidOf('inventory_subnets', 'Guest LAN'),
      address: '198.51.100.5',
      assetUid: tv,
      status: 'assigned',
    });
    logical = await view('logical');
    expect(logical.links.map((link) => link.conflicts)).toEqual([
      ['differs-from-record'],
      ['differs-from-record'],
    ]);

    // The same range in a second address context: the source does not say which one.
    await addressPlan('Lab');
    logical = await view('logical');
    expect(sentences(logical)).toEqual(['TV address Guest LAN']);
    expect(logical.ambiguousAddresses).toBe(1);
  });

  it('says when a source is waiting, partial, failed or out of date', async () => {
    const source = connection('Controller');
    await consent(source);
    expect((await view('physical')).sources).toMatchObject([{ state: 'waiting' }]);
    const save = (report: object) =>
      lab.sqlite
        .prepare('UPDATE inventory_device_sources SET collection = ? WHERE connection_id = ?')
        .run(JSON.stringify(report), source);
    const reading = {
      observedAt: Date.now(),
      gaps: ['truncated'],
      connected: 0,
      wired: 0,
      wireless: 0,
      unattributed: 0,
      accessPoints: [
        {
          id: 'ap-1',
          name: 'Empty AP',
          state: 'connected',
          clients: { '2.4': 0, '5': 0, '6': 0, unknown: 0 },
        },
      ],
    };
    save({ attemptedAt: Date.now(), failure: null, reading });
    let physical = await view('physical');
    expect(physical.sources).toMatchObject([{ state: 'current', partial: true }]);
    expect(nodeNamed(physical, 'Empty AP').status).toBe('online');
    save({ attemptedAt: Date.now(), failure: 'auth', reading });
    expect((await view('physical')).sources).toMatchObject([{ state: 'failed' }]);
    save({ attemptedAt: 1, failure: null, reading: { ...reading, observedAt: 1 } });
    physical = await view('physical');
    expect(physical.sources).toMatchObject([{ state: 'stale' }]);
    expect(nodeNamed(physical, 'Empty AP').status).toBe('stale');
  });
});

it.each(['physical', 'logical', 'services'] as const)(
  'does not load the history of sightings to draw the %s view',
  async (name) => {
    const id = connection('Lab controller');
    await consent(id);
    const uid = await register('Roaming phone');
    const { asset } = lab.sqlite
      .prepare('SELECT id AS asset FROM inventory_assets WHERE uid = ?')
      .get(uid)!;
    const insert = lab.sqlite.prepare(
      `INSERT INTO inventory_device_sightings(connection_id,generation,external_id,asset_id,presence,
         link_type,access_point_key,first_seen_at,last_seen_at,valid_until,ended_at)
       VALUES(?,1,?,?,1,'wifi','ap-1',?,?,?,?)`,
    );
    const past = Date.now() - 60_000;
    lab.sqlite.exec('BEGIN');
    for (let index = 0; index < 500; index++) {
      insert.run(id, `past-${index}`, null, past, past, past, past);
      // Every roam of a registered device leaves one of these for a day.
      insert.run(id, `roam-${index}`, asset!, past, past, past, past);
    }
    lab.sqlite.exec('COMMIT');

    let most = 0;
    const prepare = lab.sqlite.prepare.bind(lab.sqlite);
    const spy = vi.spyOn(lab.sqlite, 'prepare').mockImplementation((sql) => {
      const statement = prepare(sql);
      const all = statement.all.bind(statement);
      statement.all = ((...params: []) => {
        const rows = all(...params);
        most = Math.max(most, rows.length);
        return rows;
      }) as typeof statement.all;
      return statement;
    });
    await view(name);
    spy.mockRestore();
    expect(most).toBeLessThan(100);
  },
);

it('tells agents nothing about links or registered devices, and audits no names', async () => {
  const a = await register('Private phone');
  const b = await register('Private router');
  await addLink(a, { type: 'device', uid: b, medium: 'cable' }, 'Private port');
  const { token } = await lab.send<{ token: string }>('POST', '/api/agents', {
    name: 'bot',
    scopes: ['inventory:read', 'services:read'],
  });
  const client = new Client({ name: 'synthetic-agent', version: '1' });
  const server = createMcp(lab.sqlite, { token });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await Promise.all([client.connect(clientSide), server.connect(serverSide)]);
  const { tools } = await client.listTools();
  expect(tools.some((tool) => tool.name.includes('topology'))).toBe(false);
  const listed = await client.callTool({ name: 'list_inventory', arguments: {} });
  expect(JSON.stringify(listed)).not.toContain('Private');
  await client.close();
  await server.close();
  const audit = JSON.stringify(lab.sqlite.prepare('SELECT * FROM audit_events').all());
  expect(audit).toContain('inventory-link');
  expect(audit).not.toContain('Private');
});

it('carries manual links in a portable file, once, under a new version', async () => {
  const plan = await addressPlan('Home', '192.0.2.0/24', 10);
  const a = await register('Desk');
  const b = await register('Router');
  await addLink(a, { type: 'device', uid: b, medium: 'cable' }, 'port 3');
  await addLink(a, { type: 'subnet', uid: plan.subnet });
  await addLink(b, { type: 'internet' }, 'fiber');
  const content = (await lab.call('GET', '/api/config/export?format=json&inventory=true')).body;
  expect(JSON.parse(content)).toMatchObject({ version: 15 });

  const target = await inventoryApp(':memory:', options);
  try {
    const preview = await target.send<ImportPreview>('POST', '/api/config/import/preview', {
      content,
    });
    expect(preview.plan.inventory!.notices).toEqual([]);
    await target.send('POST', '/api/config/import/apply', { content });
    const held = () =>
      target.sqlite
        .prepare(
          'SELECT medium, internet, label, ended_at FROM inventory_topology_links ORDER BY id',
        )
        .all();
    expect(held()).toEqual([
      { medium: 'cable', internet: 0, label: 'port 3', ended_at: null },
      { medium: null, internet: 0, label: '', ended_at: null },
      { medium: null, internet: 1, label: 'fiber', ended_at: null },
    ]);
    // Ended here on purpose: importing the same file again does not bring it back.
    target.sqlite.prepare('UPDATE inventory_topology_links SET ended_at = created_at').run();
    await target.send('POST', '/api/config/import/apply', { content });
    expect(held()).toHaveLength(3);
  } finally {
    await target.close();
  }
});

const identify = (uid: string, connectionId: number, key: string) =>
  addLink(uid, { type: 'access-point', connectionId, key });
const archive = async (uid: string) => {
  const { version } = lab.sqlite
    .prepare('SELECT version FROM inventory_assets WHERE uid = ?')
    .get(uid)!;
  await lab.send('POST', `/api/inventory/assets/${uid}/retirement`, {
    version: Number(version),
    mode: 'archive',
    on: new Date().toISOString().slice(0, 10),
  });
};
const storedLinks = () =>
  lab.sqlite
    .prepare('SELECT created_at, ended_at FROM inventory_topology_links ORDER BY id')
    .all()
    .map((row) => ({ createdAt: Number(row.created_at), endedAt: row.ended_at as number | null }));

/** A consented source with one access point, and a record said to be it. */
async function identifiedPoint() {
  const source = connection('Controller');
  await consent(source);
  collect(source, [wifi('someone', 'ap-1')]);
  const room = await register('Room AP');
  expect((await identify(room, source, 'ap-1')).statusCode).toBe(201);
  return { source, room };
}

it('never dates a link to a record or subnet by when the source first saw the item', async () => {
  const source = connection('Controller');
  await consent(source);
  const phone = await register('Phone');
  const tv = await register('TV');
  const seen = Date.now() - 10_000;
  collect(
    source,
    [wifi('phone', 'ap-1'), { externalId: 'tv', presence: true, address: '192.0.2.20' }],
    seen,
  );
  // Everything below is recorded after the source saw both.
  await claim(phone, 'phone', source);
  await claim(tv, 'tv', source);
  await identify(await register('Room AP'), source, 'ap-1');
  await addressPlan('Home');

  const dated = { since: null, reportedSince: seen };
  expect((await view('physical')).links).toMatchObject([dated]);
  expect((await view('logical')).links).toMatchObject([dated]);
});

it('ends identifications of an edited connection when the clock went back', async () => {
  const { source } = await identifiedPoint();
  lab.sqlite
    .prepare('UPDATE inventory_topology_links SET created_at = ?')
    .run(Date.now() + 3_600_000);
  expect(() => endAccessPointLinks(lab.sqlite, source)).not.toThrow();
  const [held] = storedLinks();
  expect(held!.endedAt).toBe(held!.createdAt);
});

it('keeps ended identifications within the history cap and lets a person erase them', async () => {
  const { source } = await identifiedPoint();
  const ids = lab.sqlite.prepare('SELECT id FROM inventory_assets ORDER BY id').all();
  const other = await register('Other');
  await register('Another');
  await cable(other, (await view('physical')).nodes.find((n) => n.name === 'Another')!.uid!);
  const insert = lab.sqlite.prepare(
    `INSERT INTO inventory_topology_links(asset_id,vlan_id,connection_id,access_point_key,
       created_at,ended_at) VALUES (?, NULL, ?, ?, 1, ?)`,
  );
  lab.sqlite.exec('BEGIN');
  for (let index = 0; index < TOPOLOGY_LIMITS.endedKept; index++)
    insert.run(ids[0]!.id, source, `old-${index}`, 2 + index);
  lab.sqlite.exec('COMMIT');

  endAccessPointLinks(lab.sqlite, source);
  expect(storedLinks().filter((row) => row.endedAt !== null)).toHaveLength(
    TOPOLOGY_LIMITS.endedKept,
  );
  const [newest] = (await view('physical')).ended;
  expect(newest).toMatchObject({
    fromName: 'Room AP',
    toName: 'Controller',
    kind: 'access-point',
  });
  // The vendor's key is not needed to say which entry this is.
  expect(JSON.stringify(newest)).not.toContain('ap-1');
  await lab.send('DELETE', `/api/inventory/topology/links/${newest!.linkId}`);
  expect((await view('physical')).ended[0]!.linkId).not.toBe(newest!.linkId);
});

it('ends the links of an archived record and keeps them in reach', async () => {
  const { source, room } = await identifiedPoint();
  const laptop = await register('Laptop');
  const hub = await register('Switch');
  await cable(laptop, hub);
  expect(await lab.send('GET', `/api/inventory/assets/${laptop}/retirement`)).toMatchObject({
    topologyLinks: 1,
  });

  await archive(laptop);
  await archive(room);
  expect(storedLinks().filter((row) => row.endedAt === null)).toEqual([]);
  const physical = await view('physical');
  expect(physical.ended.map((item) => `${item.fromName} > ${item.toName}`).sort()).toEqual([
    'Laptop > Switch',
    'Room AP > Controller',
  ]);
  // The access point is free to be said to be another record.
  expect((await identify(await register('New AP'), source, 'ap-1')).statusCode).toBe(201);
});

it('does not import a link in force onto an archived record', async () => {
  const a = await register('Desk');
  const b = await register('Router');
  await cable(a, b);
  const file = JSON.parse(
    (await lab.call('GET', '/api/config/export?format=json&inventory=true')).body,
  ) as { inventory: { assets: { uid: string; archived: boolean }[] } };
  file.inventory.assets.find((item) => item.uid === b)!.archived = true;

  const target = await inventoryApp(':memory:', options);
  try {
    const content = JSON.stringify(file);
    const preview = await target.send<ImportPreview>('POST', '/api/config/import/preview', {
      content,
    });
    expect(preview.plan.inventory!.notices).toMatchObject([{ code: 'not-added' }]);
    await target.send('POST', '/api/config/import/apply', { content });
    expect(
      target.sqlite.prepare('SELECT count(*) AS n FROM inventory_topology_links').get(),
    ).toEqual({ n: 0 });
  } finally {
    await target.close();
  }
});

/** Which links show traffic, and whose counters each one carries. */
const carried = (topology: Topology) =>
  topology.links.flatMap((link) =>
    link.traffic ? [`${sentence(topology, link)}: ${named(topology, link.traffic.node)}`] : [],
  );

describe('the traffic of a link', () => {
  const BLOCK = 300_000;
  /** Gives a record a sighting whose counters moved 7.5 MB in the block under way. */
  async function measured(uid: string, source: number, key: string) {
    collect(source, [wifi(key, 'hall')]);
    await claim(uid, key, source);
    const { id } = lab.sqlite
      .prepare('SELECT id FROM inventory_device_sightings WHERE external_id = ?')
      .get(key)!;
    lab.sqlite
      .prepare('INSERT INTO network_client_traffic VALUES (?, ?, ?, ?, ?)')
      .run(Number(id), Math.floor(Date.now() / BLOCK) * BLOCK, 7_500_000, 750_000, 60_000);
  }
  it('puts a record own counters on its one physical link, while the source may say so', async () => {
    const source = connection('Controller');
    await consent(source);
    const desk = await register('Desk');
    await measured(desk, source, 'desk-nic');
    expect(carried(await view('physical'))).toEqual(['Desk wireless AP hall: Desk']);

    await consent(source, false);
    expect(carried(await view('physical'))).toEqual([]);
  });

  it('draws nothing when a second link could be carrying the bytes', async () => {
    const source = connection('Controller');
    await consent(source);
    const hub = await register('Hub');
    const desk = await register('Desk');
    await cable(desk, hub);
    await measured(desk, source, 'desk-nic');
    const topology = await view('physical');
    expect(topology.links).toHaveLength(2);
    expect(carried(topology)).toEqual([]);
  });

  it('leaves out whatever forwards for others and where the internet enters', async () => {
    const source = connection('Controller');
    await consent(source);
    const router = await register('Router');
    const hub = await register('Hub');
    const desk = await register('Desk');
    await cable(hub, router);
    await cable(desk, hub);
    await addLink(router, { type: 'internet' });
    const insert = async (uid: string, key: string) => {
      await measured(uid, source, key);
      // Forget what the source says it hangs from: only the recorded cables are left.
      lab.sqlite.exec('UPDATE inventory_device_sightings SET access_point_key = NULL');
    };
    await insert(desk, 'desk-nic');
    await insert(hub, 'hub-nic');
    await insert(router, 'router-nic');
    const topology = await view('physical');
    expect(carried(topology)).toEqual(['Desk cable Hub: Desk']);
    expect(topology.links.find((link) => link.traffic)!.traffic).toMatchObject({
      downloadBps: 1_000_000,
      uploadBps: 100_000,
      source: { connectionId: source, name: 'Controller' },
    });
  });
});
