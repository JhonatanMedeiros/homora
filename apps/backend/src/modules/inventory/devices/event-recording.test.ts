/**
 * Changes on the network, through the real collector over synthetic readings and a fake clock:
 * what counts as a change, what stays unknown, and every way the history is removed.
 */
import { createDatabase, getSqliteHandle } from '@homora/db';
import type { NetworkClientsReading } from '@homora/integrations/backend';
import type { NetworkEventEntry, NetworkEventsQuery } from '@homora/contracts';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { createNetworkCollector } from './collector.js';
import { resetDeviceSource, setDeviceSource, withdrawAllConsent } from './device-sources.js';
import { adoptDevice, eraseDeviceHistory, removeDevice } from './device-writes.js';
import { recordTransitions } from './event-recording.js';
import { listNetworkEvents } from './event-views.js';
import { linkSighting } from './sighting-links.js';
import { purgeSightings } from './sightings.js';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const START = Date.UTC(2026, 2, 10, 12);
const collects = () => true;

let database: ReturnType<typeof createDatabase>;
let db: ReturnType<typeof getSqliteHandle>;
let id: number;
let now: number;
let next: NetworkClientsReading | Error;
let collector: ReturnType<typeof createNetworkCollector>;

beforeEach(() => {
  database = createDatabase(':memory:');
  db = getSqliteHandle(database.db);
  id = Number(
    db
      .prepare(
        `INSERT INTO integration_instances(type, name, public_config) VALUES('omada', 'Controller', '{}')`,
      )
      .run().lastInsertRowid,
  );
  now = START;
  setDeviceSource(db, collects, id, { individual: true, erase: false }, START);
  collector = createNetworkCollector({
    db,
    read: () => (next instanceof Error ? Promise.reject(next) : Promise.resolve(next)),
    onFailure: () => {},
    clock: () => now,
  });
});
afterEach(() => database.close());

type Client = NetworkClientsReading['clients'][number];
const client = (name: string, ap = 'ap1', more: Partial<Client> = {}): Client => ({
  id: `id-${name}`,
  mac: null,
  hostname: name,
  address: null,
  linkType: 'wifi',
  online: true,
  accessPoint: { id: ap, name: ap.toUpperCase() },
  band: '5',
  signalDbm: -60,
  signalPercent: null,
  ...more,
});
const reading = (
  clients: Client[],
  more: Partial<NetworkClientsReading> = {},
): NetworkClientsReading => ({ clients, accessPoints: [], gaps: [], ...more });

/** One collection `minutes` after the start. */
async function at(minutes: number, value: NetworkClientsReading | Client[] | Error) {
  now = START + minutes * MINUTE;
  next = Array.isArray(value) ? reading(value) : value;
  await collector.collect(id);
}

const list = (query: Partial<NetworkEventsQuery> = {}) =>
  listNetworkEvents(db, collects, { period: '24h', limit: 200, ...query }, now);
const entries = <T extends NetworkEventEntry['type']>(
  type: T,
  query?: Partial<NetworkEventsQuery>,
) =>
  list(query).entries.filter(
    (entry): entry is Extract<NetworkEventEntry, { type: T }> => entry.type === type,
  );
const summary = (query?: Partial<NetworkEventsQuery>) =>
  entries('change', query).map((entry) => [
    entry.kind,
    entry.client?.name ?? entry.toAccessPoint,
    (entry.at - START) / MINUTE,
  ]);
const stored = () =>
  ['network_events', 'network_event_states', 'network_source_periods'].map(
    (table) => db.prepare(`SELECT count(*) AS n FROM ${table}`).get()!.n,
  );

const phone = client('phone');
const laptop = client('laptop');
const tv = client('tv');

it('takes the first reading as the starting point, not as arrivals', async () => {
  await at(0, [phone, laptop]);
  await at(1, [phone, laptop]);
  expect(summary()).toEqual([]);
  expect(entries('gap')).toEqual([]);
});

it('records a departure only when two complete readings in a row miss the client', async () => {
  await at(0, [phone, laptop]);
  await at(1, [phone]);
  expect(summary()).toEqual([]);
  await at(2, [phone]);
  expect(entries('change')).toMatchObject([
    {
      kind: 'left',
      present: false,
      at: START + MINUTE,
      since: START,
      client: { name: 'laptop', deviceUid: null },
      source: { connectionId: id, name: 'Controller' },
    },
  ]);
});

it('records an arrival, and a later short interruption as its own single entry', async () => {
  await at(0, [phone]);
  await at(1, [phone, laptop]);
  expect(summary()).toEqual([['connected', 'laptop', 1]]);
  for (const minute of [20, 21]) await at(minute, [phone, laptop]);
  await at(22, [phone]);
  await at(23, [phone]);
  await at(24, [phone, laptop]);
  expect(summary()).toEqual([
    ['intermittent', 'laptop', 22],
    ['connected', 'laptop', 1],
  ]);
  expect(entries('change')[0]).toMatchObject({
    present: true,
    changes: 2,
    since: START + 21 * MINUTE,
    lastAt: START + 24 * MINUTE,
  });
});

it('folds a flapping client into one entry', async () => {
  await at(0, [phone, laptop]);
  for (const [minute, list_] of [
    [1, [phone]],
    [2, [phone]],
    [3, [phone, laptop]],
    [4, [phone]],
    [5, [phone]],
    [6, [phone, laptop]],
  ] as const)
    await at(minute, [...list_]);
  expect(entries('change')).toMatchObject([
    {
      kind: 'intermittent',
      present: true,
      changes: 4,
      at: START + MINUTE,
      lastAt: START + 6 * MINUTE,
    },
  ]);
});

it('records a change of access point, and ping-pong as one entry', async () => {
  await at(0, [client('phone', 'ap1')]);
  await at(1, [client('phone', 'ap2')]);
  expect(entries('change')).toMatchObject([
    { kind: 'roamed', fromAccessPoint: 'AP1', toAccessPoint: 'AP2', changes: 1 },
  ]);
  await at(2, [client('phone', 'ap1')]);
  await at(3, [client('phone', 'ap2')]);
  expect(entries('change')).toMatchObject([
    { kind: 'roamed', fromAccessPoint: 'AP1', toAccessPoint: 'AP2', changes: 3 },
  ]);
  await at(4, [client('phone', 'ap3')]);
  expect(entries('change')).toHaveLength(2);
  // A band change alone is not an access point change.
  await at(5, [client('phone', 'ap3', { band: '2.4' })]);
  expect(entries('change')).toHaveLength(2);
});

it('leaves a gap, and no disconnections, when the collector was stopped', async () => {
  await at(0, [phone, laptop, tv]);
  await at(1, [phone, laptop, tv]);
  await at(40, [phone]);
  await at(41, [phone]);
  await at(42, [phone]);
  expect(summary()).toEqual([]);
  expect(entries('gap')).toMatchObject([
    { kind: 'unread', at: START + MINUTE, until: START + 40 * MINUTE, failure: null },
  ]);
});

it('names why a source could not be read, and forgives a single failed attempt', async () => {
  await at(0, [phone, laptop]);
  await at(1, Object.assign(new Error('synthetic'), { networkFailure: 'auth' }));
  await at(2, [phone, laptop]);
  expect(entries('gap')).toEqual([]);
  for (const minute of [3, 4, 5])
    await at(minute, Object.assign(new Error('synthetic'), { networkFailure: 'auth' }));
  expect(entries('gap')).toMatchObject([
    { kind: 'unread', at: START + 2 * MINUTE, until: null, failure: 'auth' },
  ]);
  await at(6, [phone]);
  await at(7, [phone]);
  expect(summary()).toEqual([]);
  expect(entries('gap')).toMatchObject([
    { at: START + 2 * MINUTE, until: START + 6 * MINUTE, failure: 'auth' },
  ]);
});

it('does not duplicate events when the same reading is processed again', async () => {
  await at(0, [phone, laptop]);
  await at(1, [phone]);
  await at(1, [phone]);
  expect(summary()).toEqual([]);
  await at(2, [phone]);
  const before = stored();
  await at(2, [phone]);
  // A late batch is as inert as a repeated one.
  await at(1, [phone, laptop]);
  now = START + 2 * MINUTE;
  recordTransitions(db, {
    connectionId: id,
    generation: 1,
    observedAt: now,
    clients: [phone],
    accessPoints: [],
    gaps: [],
  });
  expect(stored()).toEqual(before);
  expect(summary()).toEqual([['left', 'laptop', 1]]);
});

it('concludes no departure from incomplete readings, and says they were incomplete', async () => {
  await at(0, [phone, laptop]);
  for (const minute of [1, 2, 3]) await at(minute, reading([phone], { gaps: ['page-failed'] }));
  expect(summary()).toEqual([]);
  expect(entries('gap')).toMatchObject([{ kind: 'incomplete', at: START + MINUTE, until: null }]);
  // Seen again after being left out: nothing happened as far as anyone knows.
  await at(4, [phone, laptop]);
  expect(summary()).toEqual([]);
});

it('announces no arrival against an incomplete reading', async () => {
  await at(0, reading([phone], { gaps: ['truncated'] }));
  await at(1, [phone, laptop]);
  expect(summary()).toEqual([]);
});

it('keeps reading departures when only the address leases are missing', async () => {
  await at(0, reading([phone, laptop], { gaps: ['leases-unavailable'] }));
  await at(1, reading([phone], { gaps: ['leases-unavailable'] }));
  await at(2, reading([phone], { gaps: ['leases-unavailable'] }));
  expect(summary()).toEqual([['left', 'laptop', 1]]);
});

it('does not take a list that suddenly empties for everyone leaving', async () => {
  await at(0, [phone, laptop, tv]);
  await at(1, []);
  await at(2, []);
  expect(summary()).toEqual([]);
  expect(entries('gap')).toMatchObject([{ kind: 'incomplete' }]);
});

const points = (second: 'connected' | 'disconnected') => ({
  accessPoints: [
    { id: 'ap1', name: 'AP1', status: 'connected' as const },
    { id: 'ap2', name: 'AP2', status: second },
  ],
});

it('records an access point going down and keeps its clients unknown', async () => {
  const there = client('tv', 'ap2');
  await at(0, reading([phone, there], points('connected')));
  await at(1, reading([phone], points('disconnected')));
  await at(2, reading([phone], points('disconnected')));
  expect(summary()).toEqual([['ap-offline', 'AP2', 1]]);
  expect(entries('change')[0]!.client).toBeNull();
  await at(30, reading([phone, there], points('connected')));
  // After a gap the state is taken again without inventing when it came back.
  expect(summary()).toEqual([['ap-offline', 'AP2', 1]]);
});

it('filters by category and device, and keeps gaps visible under either', async () => {
  await at(0, [client('phone', 'ap1'), laptop]);
  await at(1, [client('phone', 'ap2')]);
  await at(2, [client('phone', 'ap2')]);
  await at(40, [client('phone', 'ap2')]);
  db.exec(`INSERT INTO inventory_assets(uid,kind,category_id,name,created_at,updated_at)
    VALUES('asset-phone','equipment',(SELECT id FROM inventory_categories LIMIT 1),'My phone',1,1)`);
  adoptDevice(db, 'asset-phone', {
    icon: '',
    tags: [],
    linkType: 'wifi',
    macs: [],
    hostUid: null,
  });
  const sighting = db
    .prepare(
      `SELECT id FROM inventory_device_sightings WHERE external_id='id-phone' AND ended_at IS NULL`,
    )
    .get()!.id as number;
  linkSighting(db, 'asset-phone', sighting);
  expect(summary({ category: 'presence' })).toEqual([['left', 'laptop', 1]]);
  expect(summary({ category: 'access-point' })).toEqual([['roamed', 'My phone', 1]]);
  expect(summary({ category: 'connectivity' })).toEqual([]);
  expect(summary({ device: 'asset-phone' })).toEqual([['roamed', 'My phone', 1]]);
  for (const query of [{ category: 'presence' as const }, { device: 'asset-phone' }])
    expect(entries('gap', query)).toHaveLength(1);
  expect(list().devices).toEqual([{ uid: 'asset-phone', name: 'My phone' }]);
  expect(() => list({ device: 'nothing' })).toThrow('inventory-not-found');
});

it('pages newest first and says when it left entries out', async () => {
  await at(0, [phone]);
  await at(1, [phone, laptop]);
  await at(2, [phone, laptop, tv]);
  expect(list({ limit: 1 })).toMatchObject({ truncated: true });
  expect(summary({ limit: 1 })).toEqual([['connected', 'tv', 2]]);
  expect(list({ limit: 2 })).toMatchObject({ truncated: false });
});

/** A departure recorded, so every table has something to lose. */
async function history() {
  await at(0, [phone, laptop]);
  await at(1, [phone]);
  await at(2, [phone]);
  expect(stored()[0]).toBe(1);
}

it('keeps client changes for a day and source history for thirty', async () => {
  await history();
  now = START + DAY + 3 * MINUTE;
  expect(entries('change')).toEqual([]);
  expect(entries('change', { period: '7d' })).toEqual([]);
  expect(stored()).toEqual([0, 0, 1]);
  // What was not read since stays a visible gap.
  expect(entries('gap', { period: '7d' })).toMatchObject([{ until: null }]);
  purgeSightings(db, START + 31 * DAY);
  expect(stored()).toEqual([0, 0, 0]);
});

it.each([
  [
    'consent is withdrawn',
    () => setDeviceSource(db, collects, id, { individual: false, erase: false }, now),
  ],
  [
    'history is erased',
    () => setDeviceSource(db, collects, id, { individual: true, erase: true }, now),
  ],
  ['the connection changes', () => resetDeviceSource(db, id)],
  ['a restored copy starts', () => withdrawAllConsent(db)],
  [
    'the connection is deleted',
    () => db.prepare('DELETE FROM integration_instances WHERE id=?').run(id),
  ],
])('removes changes, states and coverage when %s', async (_, act) => {
  await history();
  act();
  expect(stored()).toEqual([0, 0, 0]);
});

it('removes the changes of an erased or removed device, without announcing it again', async () => {
  await at(0, [phone]);
  await at(1, [phone, laptop]);
  db.exec(`INSERT INTO inventory_assets(uid,kind,category_id,name,created_at,updated_at)
    VALUES('asset-laptop','equipment',(SELECT id FROM inventory_categories LIMIT 1),'Laptop',1,1)`);
  adoptDevice(db, 'asset-laptop', {
    icon: '',
    tags: [],
    linkType: 'wifi',
    macs: [],
    hostUid: null,
  });
  const link = () =>
    linkSighting(
      db,
      'asset-laptop',
      db
        .prepare(
          `SELECT id FROM inventory_device_sightings WHERE external_id='id-laptop' AND ended_at IS NULL`,
        )
        .get()!.id as number,
    );
  link();
  expect(stored()[0]).toBe(1);
  eraseDeviceHistory(db, 'asset-laptop');
  expect(stored()[0]).toBe(0);
  await at(2, [phone, laptop]);
  expect(summary()).toEqual([]);
  link();
  await at(3, [phone]);
  await at(4, [phone]);
  expect(stored()[0]).toBe(1);
  removeDevice(db, 'asset-laptop');
  expect(stored()[0]).toBe(0);
});

it('stores nothing for a consent that was withdrawn while reading', async () => {
  await at(0, [phone, laptop]);
  setDeviceSource(db, collects, id, { individual: false, erase: false }, now);
  recordTransitions(db, {
    connectionId: id,
    generation: 1,
    observedAt: START + MINUTE,
    clients: [phone],
    accessPoints: [],
    gaps: [],
  });
  expect(stored()).toEqual([0, 0, 0]);
});
