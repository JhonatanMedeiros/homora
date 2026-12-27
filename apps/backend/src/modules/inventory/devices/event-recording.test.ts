/**
 * Changes on the network, through the real collector over synthetic readings and a fake clock:
 * what counts as a change, what stays unknown, and every way the history is removed.
 */
import { createDatabase, getSqliteHandle } from '@homora/db';
import type { NetworkClientsReading } from '@homora/integrations/backend';
import type { NetworkEventEntry, NetworkEventsQuery } from '@homora/contracts';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { retireAsset } from '../history/index.js';
import { createNetworkCollector } from './collector.js';
import { resetDeviceSource, setDeviceSource, withdrawAllConsent } from './device-sources.js';
import { adoptDevice, eraseDeviceHistory, removeDevice } from './device-writes.js';
import { recordTransitions } from './event-recording.js';
import { listNetworkEvents } from './event-views.js';
import { linkSighting, unlinkSighting } from './sighting-links.js';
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
/** The access points a source lists, as `ap1` and so on, without a state of their own. */
const listedPoints = (...ids: string[]) =>
  ids.map((point) => ({ id: point, name: point.toUpperCase(), status: 'unknown' as const }));
const reading = (
  clients: Client[],
  more: Partial<NetworkClientsReading> = {},
): NetworkClientsReading => ({
  clients,
  accessPoints: listedPoints('ap1', 'ap2', 'ap3'),
  gaps: [],
  ...more,
});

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

it('counts the current unknown band without creating events from the retained band', async () => {
  await at(0, [phone]);
  await at(1, [client('phone', 'ap1', { band: null, signalDbm: null })]);
  const row = db
    .prepare('SELECT band, signal_dbm FROM inventory_device_sightings WHERE ended_at IS NULL')
    .get();
  expect(row).toEqual({ band: '5', signal_dbm: null });
  const storedReport = db
    .prepare('SELECT collection FROM inventory_device_sources WHERE connection_id = ?')
    .get(id);
  const report = JSON.parse(String(storedReport!.collection));
  expect(report.reading.accessPoints[0].clients).toEqual({ '2.4': 0, '5': 0, '6': 0, unknown: 1 });
  expect(summary()).toEqual([]);
  await at(2, [client('phone', 'ap1', { band: '2.4' })]);
  expect(summary()).toEqual([]);
});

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

it('keeps reading departures when only the extra measures are missing', async () => {
  await at(0, reading([phone, laptop], { gaps: ['measures-unavailable'] }));
  await at(1, reading([phone], { gaps: ['measures-unavailable'] }));
  await at(2, reading([phone], { gaps: ['measures-unavailable'] }));
  expect(summary()).toEqual([['left', 'laptop', 1]]);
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
  expect(list().devices).toEqual([
    { uid: 'asset-phone', name: 'My phone', icon: '', deviceType: null },
  ]);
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

it('compares an access point for as long as its changes are kept, and a client for a day', async () => {
  await at(0, reading([phone, client('tv', 'ap2')], points('connected')));
  await at(1, reading([phone], points('disconnected')));
  // A day and an hour of readings that do not list it, close enough to stay comparable.
  for (let minute = 3; minute <= 25 * 60; minute += 2)
    await at(minute, reading([phone], { accessPoints: listedPoints('ap1') }));
  purgeSightings(db, now);
  expect(
    db
      .prepare(
        `SELECT count(*) AS n FROM network_event_states WHERE subject='client' AND seen_at < ?`,
      )
      .get(now - DAY)!.n,
  ).toBe(0);
  await at(25 * 60 + 1, reading([phone], points('connected')));
  expect(summary({ period: '7d' })).toEqual([
    ['ap-online', 'AP2', 25 * 60 + 1],
    ['ap-offline', 'AP2', 1],
  ]);
  purgeSightings(db, now + 31 * DAY);
  expect(stored()).toEqual([0, 0, 0]);
});

it('keeps the history when consent cannot be withdrawn with it', async () => {
  await history();
  const before = stored();
  db.exec(`CREATE TRIGGER refuse_withdrawal BEFORE UPDATE ON inventory_device_sources
    BEGIN SELECT RAISE(ABORT, 'refused'); END`);
  expect(() => resetDeviceSource(db, id)).toThrow('refused');
  expect(stored()).toEqual(before);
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

it('names no archived record, though its ended interval is still linked', async () => {
  await at(0, [phone]);
  await at(1, [phone, laptop]);
  db.exec(`INSERT INTO inventory_assets(uid,kind,category_id,name,created_at,updated_at)
    VALUES('asset-laptop','equipment',(SELECT id FROM inventory_categories LIMIT 1),'My laptop',1,1)`);
  adoptDevice(db, 'asset-laptop', {
    icon: '',
    tags: [],
    linkType: 'wifi',
    macs: [],
    hostUid: null,
  });
  const sighting = db
    .prepare("SELECT id FROM inventory_device_sightings WHERE external_id = 'id-laptop'")
    .get()!;
  linkSighting(db, 'asset-laptop', Number(sighting.id));
  expect(entries('change')[0]!.client).toEqual({ name: 'My laptop', deviceUid: 'asset-laptop' });

  retireAsset(db, 'asset-laptop', { version: 1, mode: 'archive', on: '2026-03-10' });

  expect(entries('change')[0]!.client).toEqual({ name: 'laptop', deviceUid: null });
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

it('keeps clients unknown when their access point drops out of the reading', async () => {
  const there = [client('phone', 'ap1'), client('laptop', 'ap1')];
  const stays = client('tv', 'ap2');
  await at(0, [...there, stays]);
  for (const minute of [1, 2, 3])
    await at(minute, reading([stays], { accessPoints: listedPoints('ap2') }));
  expect(summary()).toEqual([]);
  // Listed again and still without them: now the source can tell they are gone.
  await at(4, [stays]);
  await at(5, [stays]);
  expect(entries('change')).toHaveLength(2);
  expect(summary()).toEqual(
    expect.arrayContaining([
      ['left', 'laptop', 4],
      ['left', 'phone', 4],
    ]),
  );
});

it('does not tie a client now on a cable to the access point it used', async () => {
  const wired = client('laptop', 'ap1', { linkType: 'wired', accessPoint: null });
  await at(0, [client('laptop', 'ap1'), tv]);
  await at(1, [wired, tv]);
  for (const minute of [2, 3])
    await at(minute, reading([tv], { accessPoints: listedPoints('ap2') }));
  // The television's own access point is not listed, so only the cabled client is concluded.
  expect(summary()).toEqual([['left', 'laptop', 2]]);
});

const unfinished = (...clients: Client[]) => reading(clients, { gaps: ['page-failed'] });

it('keeps an open gap on the first page, however many changes came after it began', async () => {
  await at(0, [client('phone', 'ap1'), client('laptop', 'ap1')]);
  await at(1, unfinished(client('phone', 'ap1'), client('laptop', 'ap1')));
  await at(2, unfinished(client('phone', 'ap2'), client('laptop', 'ap1')));
  await at(3, unfinished(client('phone', 'ap2'), client('laptop', 'ap2')));
  expect(list({ limit: 2 }).entries).toMatchObject([
    { type: 'gap', kind: 'incomplete', at: START + MINUTE, until: null },
    { type: 'change', kind: 'roamed' },
  ]);
  expect(list({ limit: 2 }).truncated).toBe(true);
});

it('places a folded entry by its latest change, not by its first', async () => {
  const cam = client('cam');
  await at(0, [phone, laptop]);
  await at(1, [phone]);
  await at(2, [phone]);
  await at(3, [phone, tv]);
  await at(4, [phone, tv, cam]);
  await at(5, [phone, tv, cam, laptop]);
  expect(summary({ limit: 1 })).toEqual([['intermittent', 'laptop', 1]]);
  expect(summary()).toEqual([
    ['intermittent', 'laptop', 1],
    ['connected', 'cam', 4],
    ['connected', 'tv', 3],
  ]);
});

it.each([
  ['left', [phone]],
  ['moved', [phone, client('laptop', 'ap2')]],
] as const)(
  'does not fold what was seen after an unlink into the device history (%s)',
  async (_, after) => {
    await at(0, [phone, client('laptop', 'ap2')]);
    await at(1, [phone, laptop]);
    await at(2, [phone]);
    await at(3, [phone]);
    await at(4, [phone, laptop]);
    db.exec(`INSERT INTO inventory_assets(uid,kind,category_id,name,created_at,updated_at)
      VALUES('asset-laptop','equipment',(SELECT id FROM inventory_categories LIMIT 1),'Laptop',1,1)`);
    adoptDevice(db, 'asset-laptop', {
      icon: '',
      tags: [],
      linkType: 'wifi',
      macs: [],
      hostUid: null,
    });
    const open = db
      .prepare(
        `SELECT id FROM inventory_device_sightings WHERE external_id='id-laptop' AND ended_at IS NULL`,
      )
      .get()!.id as number;
    linkSighting(db, 'asset-laptop', open);
    unlinkSighting(db, 'asset-laptop', open, now);
    await at(5, [...after]);
    await at(6, [...after]);
    eraseDeviceHistory(db, 'asset-laptop');
    // Only what was seen after the person said it is not that device is left.
    for (const entry of entries('change'))
      expect(entry).toMatchObject({ changes: 1, at: START + 5 * MINUTE });
    expect(entries('change')).toHaveLength(1);
  },
);

/** The most rows any one statement handed back while `act` ran. */
function mostRowsRead(act: () => unknown) {
  let most = 0;
  const prepare = db.prepare.bind(db);
  const spy = vi.spyOn(db, 'prepare').mockImplementation((sql) => {
    const statement = prepare(sql);
    const all = statement.all.bind(statement);
    statement.all = ((...params: []) => {
      const rows = all(...params);
      most = Math.max(most, rows.length);
      return rows;
    }) as typeof statement.all;
    return statement;
  });
  act();
  spy.mockRestore();
  return most;
}

/** A source read every minute for `days`, whose coverage changed at every reading. */
function alternatingCoverage(days: number) {
  const insert = db.prepare(
    `INSERT INTO network_source_periods(connection_id,generation,start_at,end_at,partial)
     VALUES(?,1,?,?,?)`,
  );
  db.exec('BEGIN');
  for (let minute = days * 24 * 60; minute >= 0; minute--)
    insert.run(id, now - minute * MINUTE, now - minute * MINUTE, minute % 2);
  db.exec('COMMIT');
}

it('loads the source history of the period asked for, not all that is kept', () => {
  now = START + 30 * DAY;
  alternatingCoverage(29);
  let found: ReturnType<typeof list> | undefined;
  // One period a minute: a day of them, never the twenty-nine kept.
  expect(mostRowsRead(() => (found = list({ period: '24h' })))).toBeLessThan(1500);
  // The last reading was complete, so the incomplete stretch ends with the one before it.
  expect(found!.entries).toMatchObject([{ type: 'gap', kind: 'incomplete', until: now - MINUTE }]);
  expect(found!.sources).toMatchObject([{ since: now - 29 * DAY }]);
});

it('keeps the start and reason of a gap that began before the period', async () => {
  await at(0, [phone]);
  for (const minute of [3, 4])
    await at(minute, Object.assign(new Error('synthetic'), { networkFailure: 'auth' }));
  now = START + 3 * DAY;
  expect(entries('gap')).toMatchObject([
    { kind: 'unread', at: START, until: null, failure: 'auth' },
  ]);
  await at(3 * 24 * 60, [phone]);
  expect(entries('gap')).toMatchObject([
    { kind: 'unread', at: START, until: START + 3 * DAY, failure: 'auth' },
  ]);
});

it('reads no more measurement failures than the page holds', () => {
  const insert = db.prepare(
    `INSERT INTO measurement_incidents(started_at,ended_at,reason,failing,measured,monitors)
     VALUES(?,?,'timeout',4,5,?)`,
  );
  db.exec(`INSERT INTO inventory_assets(uid,kind,category_id,name,created_at,updated_at)
    VALUES('asset-nas','equipment',(SELECT id FROM inventory_categories LIMIT 1),'NAS',1,1)`);
  adoptDevice(db, 'asset-nas', { icon: '', tags: [], linkType: 'wired', macs: [], hostUid: null });
  const monitor = Number(
    db.prepare(`INSERT INTO monitors(name) VALUES('NAS probe') RETURNING id`).get()!.id,
  );
  db.prepare(
    `INSERT INTO inventory_monitor_links(asset_id,monitor_id,is_primary)
     VALUES((SELECT id FROM inventory_assets WHERE uid='asset-nas'),?,1)`,
  ).run(monitor);
  // Stored text is not trusted: unreadable, or another shape, names no monitor.
  for (const text of ['not json', '{"id":1}', '["x",5,null]', `[{"id":"${monitor}"}]`])
    insert.run(now - 2 * MINUTE, now - MINUTE, text);
  for (let minute = 3; minute < 300; minute++)
    insert.run(now - minute * MINUTE, now - (minute - 1) * MINUTE, '[{"id":999999}]');
  insert.run(now - DAY / 2, now - DAY / 2 + MINUTE, JSON.stringify([{ id: monitor }]));
  let found: ReturnType<typeof list> | undefined;
  expect(mostRowsRead(() => (found = list({ device: 'asset-nas', limit: 5 })))).toBeLessThan(20);
  expect(found!.entries).toMatchObject([{ type: 'measurement', at: now - DAY / 2 }]);
});
