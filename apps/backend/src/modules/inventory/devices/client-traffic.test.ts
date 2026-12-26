/** Per client traffic: what counts, what resets it, the ranking and every way it is removed. */
import { createDatabase, getSqliteHandle } from '@homora/db';
import type { NetworkClientsReading } from '@homora/integrations/backend';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { retireAsset } from '../history/index.js';
import { recordClientTraffic } from './client-traffic.js';
import { listConsumers } from './consumer-views.js';
import { deviceUsage, latestDeviceRates } from './device-usage.js';
import { resetDeviceSource, setDeviceSource, withdrawAllConsent } from './device-sources.js';
import { purgeSightings, recordSightings } from './sightings.js';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const START = Date.UTC(2026, 2, 10, 12);
const collects = () => true;

let database: ReturnType<typeof createDatabase>;
let db: ReturnType<typeof getSqliteHandle>;
let id: number;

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
  setDeviceSource(db, collects, id, { individual: true, erase: false }, START);
});
afterEach(() => database.close());

type Client = { n: number; down: number; up?: number; connected?: number | null; ap?: string };

const client = ({ n, down, up = 0, connected, ap = 'ap1' }: Client, minutes: number) => ({
  id: `client-${n}`,
  mac: `00:00:5e:00:53:0${n}`,
  hostname: `synthetic-${n}`,
  address: null,
  linkType: 'wifi' as const,
  online: true,
  accessPoint: { id: ap, name: ap },
  band: '5' as const,
  signalDbm: -60,
  signalPercent: null,
  traffic: {
    downloadBytes: down,
    uploadBytes: up,
    connectedSeconds: connected === undefined ? 3600 + minutes * 60 : connected,
  },
});

/** One reading `minutes` after the start, stored the way the collector stores it. */
function read(minutes: number, list: Client[]) {
  const observedAt = START + minutes * MINUTE;
  const clients: NetworkClientsReading['clients'] = list.map((item) => client(item, minutes));
  recordSightings(
    db,
    {
      connectionId: id,
      generation: 1,
      observedAt,
      intervalSeconds: 60,
      sightings: clients.map((item) => ({
        externalId: item.id,
        mac: item.mac,
        hostname: item.hostname,
        linkType: item.linkType,
        presence: item.online,
        accessPointKey: item.accessPoint!.id,
      })),
    },
    observedAt,
  );
  recordClientTraffic(db, id, 1, observedAt, clients);
}
const ranking = (minutes: number, period: '1h' | '24h' = '1h') =>
  listConsumers(db, collects, period, START + minutes * MINUTE)[0]!;
const bytes = (minutes: number) =>
  ranking(minutes).items.map((item) => [item.hostname, item.downloadBytes, item.uploadBytes]);
const stored = () =>
  db.prepare('SELECT count(*) AS n FROM network_client_traffic').get() as { n: number };

it('ranks the clients by what moved between readings, never by the running total', () => {
  read(0, [
    { n: 1, down: 5_000_000 },
    { n: 2, down: 100 },
  ]);
  expect(ranking(0)).toMatchObject({ state: 'waiting', items: [] });
  read(1, [
    { n: 1, down: 5_000_100, up: 10 },
    { n: 2, down: 900_100 },
  ]);
  read(2, [
    { n: 1, down: 5_000_200, up: 20 },
    { n: 2, down: 900_100 },
  ]);
  expect(ranking(2)).toMatchObject({ state: 'measured', clients: 2 });
  expect(bytes(2)).toEqual([
    ['synthetic-2', 900_000, 0],
    ['synthetic-1', 200, 20],
  ]);
});

it('counts nothing across a repeat, a reconnection, a smaller counter or a gap', () => {
  read(0, [{ n: 1, down: 1000 }]);
  read(1, [{ n: 1, down: 2000 }]);
  read(1, [{ n: 1, down: 2000 }]);
  // Connected for less than before: a new association whose counter already passed the old one.
  read(2, [{ n: 1, down: 9000, connected: 20 }]);
  read(3, [{ n: 1, down: 10 }]);
  read(4, [{ n: 1, down: 20, connected: null }]);
  read(8, [{ n: 1, down: 50_000 }]);
  expect(bytes(8)).toEqual([['synthetic-1', 1000, 0]]);
  read(9, [{ n: 1, down: 50_500 }]);
  expect(bytes(9)).toEqual([['synthetic-1', 1500, 0]]);
});

it('counts nothing when the connected time jumps further than the window', () => {
  read(0, [{ n: 1, down: 1000 }]);
  // The same identifiers on another access point machine, associated for far longer.
  read(1, [{ n: 1, down: 50_000_000, connected: 2_000_000 }]);
  expect(stored().n).toBe(0);
  read(2, [{ n: 1, down: 50_000_300, connected: 2_000_060 }]);
  expect(bytes(2)).toEqual([['synthetic-1', 300, 0]]);
});

it('adds one client across access points, without comparing the two counters', () => {
  read(0, [{ n: 1, down: 1000 }]);
  read(1, [{ n: 1, down: 1500 }]);
  read(2, [{ n: 1, down: 90_000, ap: 'ap2' }]);
  read(3, [{ n: 1, down: 90_200, ap: 'ap2' }]);
  expect(bytes(3)).toEqual([['synthetic-1', 700, 0]]);
});

it('names a source without counters instead of ranking it as zero', () => {
  const observedAt = START;
  recordSightings(
    db,
    {
      connectionId: id,
      generation: 1,
      observedAt,
      intervalSeconds: 60,
      sightings: [{ externalId: 'client-1', presence: true }],
    },
    observedAt,
  );
  db.prepare('UPDATE inventory_device_sources SET collection = ?').run(
    JSON.stringify({
      attemptedAt: observedAt,
      failure: null,
      reading: {
        observedAt,
        gaps: [],
        connected: 1,
        wired: 1,
        wireless: 0,
        unattributed: 0,
        accessPoints: [],
      },
    }),
  );
  expect(ranking(0).state).toBe('unreported');
});

it('keeps only the period asked for and drops everything after a day', () => {
  read(0, [{ n: 1, down: 0 }]);
  read(1, [{ n: 1, down: 100 }]);
  expect(ranking(90, '1h').items).toEqual([]);
  expect(ranking(90, '24h').items).toHaveLength(1);
  purgeSightings(db, START + DAY + 10 * MINUTE);
  expect(stored().n).toBe(0);
  expect(db.prepare('SELECT count(*) AS n FROM network_client_counters').get()).toEqual({ n: 0 });
});

it.each([
  [
    'consent is turned off',
    () => setDeviceSource(db, collects, id, { individual: false, erase: false }),
  ],
  [
    'the history is erased',
    () => setDeviceSource(db, collects, id, { individual: true, erase: true }),
  ],
  ['the connection changes', () => resetDeviceSource(db, id)],
  ['a database is restored', () => withdrawAllConsent(db)],
  ['the connection is deleted', () => db.prepare('DELETE FROM integration_instances').run()],
  ['the sightings go', () => db.prepare('DELETE FROM inventory_device_sightings').run()],
])('removes the traffic when %s', (_label, remove) => {
  read(0, [{ n: 1, down: 0 }]);
  read(1, [{ n: 1, down: 100 }]);
  expect(stored().n).toBe(1);
  remove();
  expect(stored().n).toBe(0);
  expect(db.prepare('SELECT count(*) AS n FROM network_client_counters').get()).toEqual({ n: 0 });
});

it('stores nothing without consent', () => {
  setDeviceSource(db, collects, id, { individual: false, erase: false });
  read(0, [{ n: 1, down: 0 }]);
  read(1, [{ n: 1, down: 100 }]);
  expect(stored().n).toBe(0);
  expect(ranking(1)).toMatchObject({ state: 'off', items: [] });
});

const link = (assetId: number) =>
  db.prepare('UPDATE inventory_device_sightings SET asset_id = ?').run(assetId);
const asset = () =>
  Number(
    db
      .prepare(
        `INSERT INTO inventory_assets(uid, name, category_id, kind, created_at, updated_at)
         SELECT 'synthetic-record-1', 'Desktop', id, kind, 0, 0 FROM inventory_categories LIMIT 1`,
      )
      .run().lastInsertRowid,
  );

it('gives a record its latest rate, the last hour with gaps, and the day it measured', () => {
  const record = asset();
  read(0, [{ n: 1, down: 1_000 }]);
  link(record);
  read(1, [{ n: 1, down: 1_000 + 750_000 }]);
  const now = START + 2 * MINUTE;
  const usage = deviceUsage(db, [record], now).get(record)!;
  // 750,000 bytes in one measured minute.
  expect(usage.rate).toEqual({ downloadBps: 100_000, uploadBps: 0, at: START });
  expect(usage.hour).toEqual([
    ...Array.from({ length: 11 }, () => null),
    { downloadBps: 100_000, uploadBps: 0 },
  ]);
  expect([usage.dayDownloadBytes, usage.dayCoveredMs]).toEqual([750_000, MINUTE]);
  expect(usage.source).toEqual({ connectionId: id, name: 'Controller' });
  // Minutes later nothing recent was measured: unknown, not zero, while the day keeps its total.
  const later = deviceUsage(db, [record], START + 20 * MINUTE).get(record)!;
  expect(later.rate).toBeNull();
  expect(later.dayDownloadBytes).toBe(750_000);
});

it('adds the rates of two clients of one record measured at once, and not their time', () => {
  const record = asset();
  // A laptop on its cable and on Wi-Fi at the same time: two clients of one source.
  read(0, [
    { n: 1, down: 0 },
    { n: 2, down: 0 },
  ]);
  link(record);
  read(1, [
    { n: 1, down: 60_000_000 },
    { n: 2, down: 60_000_000, up: 750_000 },
  ]);
  const usage = deviceUsage(db, [record], START + 2 * MINUTE).get(record)!;
  expect(usage.rate).toEqual({ downloadBps: 16_000_000, uploadBps: 100_000, at: START });
  expect(usage.hour.at(-1)).toEqual({ downloadBps: 16_000_000, uploadBps: 100_000 });
  expect([usage.dayDownloadBytes, usage.dayCoveredMs]).toEqual([120_000_000, MINUTE]);
});

it('reads for the topology only what was measured in the two latest blocks', () => {
  const record = asset();
  read(0, [{ n: 1, down: 0 }]);
  link(record);
  expect(latestDeviceRates(db, START).size).toBe(0);
  read(1, [{ n: 1, down: 750_000 }]);
  expect(latestDeviceRates(db, START + 2 * MINUTE).get(record)).toEqual({
    downloadBps: 100_000,
    uploadBps: 0,
    at: START,
    source: { connectionId: id, name: 'Controller' },
  });
  expect(latestDeviceRates(db, START + 20 * MINUTE).size).toBe(0);
});

it('ranks the traffic of an archived record without leading to it', () => {
  const record = asset();
  read(0, [{ n: 1, down: 0 }]);
  link(record);
  read(1, [{ n: 1, down: 500 }]);
  expect(ranking(1).items[0]!.device).toMatchObject({ uid: 'synthetic-record-1' });

  retireAsset(db, 'synthetic-record-1', { version: 1, mode: 'archive', on: '2026-03-10' });

  expect(ranking(2).items).toMatchObject([
    { hostname: 'synthetic-1', device: null, downloadBytes: 500 },
  ]);
});

it('keeps no usage for a record once consent is withdrawn', () => {
  const record = asset();
  read(0, [{ n: 1, down: 0 }]);
  link(record);
  read(1, [{ n: 1, down: 500 }]);
  setDeviceSource(db, collects, id, { individual: false, erase: false }, START + 2 * MINUTE);
  expect(deviceUsage(db, [record], START + 2 * MINUTE).size).toBe(0);
});

it('adds up a roaming client without reading each interval it left behind', () => {
  // Two readings on each access point, so that every interval has something counted.
  for (let minute = 0; minute < 20; minute++)
    read(minute, [{ n: 1, down: minute * 1000, ap: `ap${Math.floor(minute / 2)}` }]);
  expect(db.prepare('SELECT count(*) AS n FROM inventory_device_sightings').get()).toEqual({
    n: 10,
  });

  const prepare = db.prepare.bind(db);
  let most = 0;
  const spy = vi.spyOn(db, 'prepare').mockImplementation((text) => {
    const statement = prepare(text);
    // Array mode is how Drizzle reads the rows of this query.
    const all = statement.all.bind(statement) as (...params: unknown[]) => unknown[];
    statement.all = ((...params: unknown[]) => {
      const rows = all(...params);
      if (text.includes('sum("network_client_traffic"')) most = Math.max(most, rows.length);
      return rows;
    }) as typeof statement.all;
    return statement;
  });
  const items = ranking(19).items;
  spy.mockRestore();

  expect(items.map((item) => [item.hostname, item.downloadBytes])).toEqual([
    ['synthetic-1', 10_000],
  ]);
  expect(most).toBe(1);
});

it('says what a ranked record is from its category, never from the default one', () => {
  const record = asset();
  read(0, [{ n: 1, down: 0 }]);
  link(record);
  read(1, [{ n: 1, down: 500 }]);
  const categorise = (key: string) =>
    db
      .prepare(
        `UPDATE inventory_assets
         SET category_id = (SELECT id FROM inventory_categories WHERE key = ?) WHERE id = ?`,
      )
      .run(key, record);
  categorise('server');
  expect(ranking(2).items[0]!.device).toMatchObject({ deviceType: 'server' });
  categorise('network');
  expect(ranking(2).items[0]!.device).toMatchObject({ deviceType: null });
});
