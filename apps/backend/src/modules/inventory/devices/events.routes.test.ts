/** The events route: existing incidents beside network history, its filters and who may read it. */
import { afterEach, beforeEach, expect, it } from 'vitest';
import type { NetworkEvents } from '@homora/contracts';
import { inventoryApp, type InventoryApp } from '../../../test-support/inventory-app.js';
import { recordSightings } from './sightings.js';

const HOUR = 3_600_000;
const PATH = '/api/inventory/network-events';
const SYNTHETIC = 'synthetic-controller';

let lab: InventoryApp;
beforeEach(async () => {
  lab = await inventoryApp(':memory:', { collectsDevices: (type) => type === SYNTHETIC });
});
afterEach(() => lab.close());

const events = (query = '') => lab.send<NetworkEvents>('GET', `${PATH}${query}`);

async function fill() {
  const now = Date.now();
  const nas = lab.service('NAS panel', 'https://nas.example.test/');
  const other = lab.service('Media', 'https://media.example.test/');
  const incident = lab.sqlite.prepare(
    'INSERT INTO service_incidents(service_id,started_at,ended_at,reason,origin) VALUES(?,?,?,?,?)',
  );
  incident.run(nas, now - HOUR, now - HOUR / 2, 'no-response', 'automatic');
  incident.run(other, now - 3 * HOUR, null, 'manual', 'manual');
  incident.run(nas, now - 40 * 24 * HOUR, now - 39 * 24 * HOUR, 'no-response', 'automatic');
  lab.sqlite
    .prepare(
      `INSERT INTO measurement_incidents(started_at,ended_at,reason,failing,measured,monitors)
       VALUES(?,?,'timeout',4,5,?)`,
    )
    .run(now - 2 * HOUR, now - 2 * HOUR + 60_000, JSON.stringify([{ id: other }]));
  const device = await lab.send<{ uid: string }>('POST', '/api/inventory/network-devices', {
    name: 'Synthetic NAS',
    categoryUid: 'category-network',
  });
  const { version } = await lab.send<{ version: number }>(
    'GET',
    `/api/inventory/assets/${device.uid}`,
  );
  await lab.send('PUT', `/api/inventory/assets/${device.uid}/monitors`, {
    version,
    links: [{ monitorId: nas, primary: true }],
  });
  return { nas, other, device: device.uid };
}

it('works with no source at all and shows the incidents already recorded', async () => {
  expect(await events()).toMatchObject({ entries: [], sources: [], truncated: false });
  const { nas, other } = await fill();
  const found = await events('?period=30d');
  expect(found.entries.map((entry) => entry.type)).toEqual(['incident', 'measurement', 'incident']);
  expect(found.entries[0]).toMatchObject({
    name: 'NAS panel',
    hasService: true,
    isHeartbeat: false,
    incident: { serviceId: nas, origin: 'automatic', reason: 'no-response' },
  });
  expect(found.entries[2]).toMatchObject({
    incident: { serviceId: other, origin: 'manual', endedAt: null },
  });
  expect(found.sources).toEqual([]);
});

it('filters incidents by category and by the probes of a device', async () => {
  const { nas, device } = await fill();
  expect((await events('?category=presence')).entries).toEqual([]);
  expect((await events('?category=connectivity')).entries).toHaveLength(3);
  const own = await events(`?device=${device}`);
  expect(own.entries).toMatchObject([{ type: 'incident', incident: { serviceId: nas } }]);
  expect((await events('?limit=1')).truncated).toBe(true);
  expect(own.devices).toEqual([{ uid: device, name: 'Synthetic NAS', icon: '', deviceType: null }]);
});

const listedKinds = async (query: string) =>
  (await events(query)).entries.map((entry) =>
    entry.type === 'incident' ? entry.incident.serviceId : entry.type,
  );

it('lists only incidents, or only those of external references, without source gaps', async () => {
  const { nas, other } = await fill();
  const probe = (name: string, url: string) =>
    Number(
      lab.sqlite
        .prepare(
          `INSERT INTO monitors(name,check_type,check_url,connectivity_reference)
           VALUES(?,'http',?,1) RETURNING id`,
        )
        .get(name, url)!.id,
    );
  const outside = probe('Outside', 'https://reference.example.com');
  const router = probe('Router page', 'http://192.168.77.1');
  const now = Date.now();
  const incident = lab.sqlite.prepare(
    'INSERT INTO service_incidents(service_id,started_at,ended_at,reason,origin) VALUES(?,?,?,?,?)',
  );
  incident.run(outside, now - 4 * HOUR, now - 4 * HOUR + 60_000, 'no-response', 'automatic');
  incident.run(router, now - 5 * HOUR, now - 5 * HOUR + 60_000, 'no-response', 'automatic');
  // A consented source with a stretch nobody read.
  const source = Number(
    lab.sqlite
      .prepare('INSERT INTO integration_instances(type,name) VALUES(?,?) RETURNING id')
      .get(SYNTHETIC, 'Controller')!.id,
  );
  await lab.send('PUT', `/api/inventory/network-sources/${source}`, { individual: true });
  lab.sqlite
    .prepare(
      `INSERT INTO network_source_periods(connection_id,generation,start_at,end_at)
       VALUES(?,1,?,?)`,
    )
    .run(source, now - 3 * HOUR, now - 2 * HOUR);
  expect(await listedKinds('')).toContain('gap');
  expect(await listedKinds('?category=connectivity')).toContain('gap');

  expect(await listedKinds('?category=incidents')).toEqual([
    nas,
    'measurement',
    other,
    outside,
    router,
  ]);
  // A private address is inside the network, so its reference says nothing about the internet.
  expect(await listedKinds('?category=internet')).toEqual([outside]);
});

it('lists a source that can report clients, on or off, without naming any client elsewhere', async () => {
  const id = Number(
    lab.sqlite
      .prepare('INSERT INTO integration_instances(type,name) VALUES(?,?) RETURNING id')
      .get(SYNTHETIC, 'Lab controller')!.id,
  );
  expect((await events()).sources).toEqual([
    { connectionId: id, name: 'Lab controller', consented: false, since: null },
  ]);
  await lab.send('PUT', `/api/inventory/network-sources/${id}`, { individual: true });
  recordSightings(lab.sqlite, {
    connectionId: id,
    generation: 1,
    observedAt: Date.now(),
    intervalSeconds: 60,
    sightings: [{ externalId: 'synthetic-1', presence: true }],
  });
  expect((await events()).sources).toMatchObject([{ consented: true }]);
});

it('refuses a signed-out reader and an unreadable query', async () => {
  expect((await lab.app.inject({ method: 'GET', url: PATH })).statusCode).toBe(401);
  for (const query of ['?period=1y', '?limit=0', '?limit=501', '?category=other', '?x=1'])
    expect((await lab.call('GET', `${PATH}${query}`)).statusCode, query).toBe(400);
  expect((await lab.call('GET', `${PATH}?device=missing`)).statusCode).toBe(404);
});
