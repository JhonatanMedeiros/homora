/** Duplicates, resets, gaps, time zones and expiry of the recorded interface traffic. */
import { createDatabase, getSqliteHandle } from '@homora/db';
import type { NetworkCountersSample } from '@homora/integrations/backend';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { purgeTraffic, recordTrafficSample, trafficHistory } from './traffic-history.js';
import { breakPairing, listTrafficSources, setTrafficRecording } from './traffic-sources.js';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** 2026-03-10T12:00:00Z, on a bucket boundary of every size. */
const START = Date.UTC(2026, 2, 10, 12);
const collects = (type: string) => type === 'openwrt';

let database: ReturnType<typeof createDatabase>;
let db: ReturnType<typeof getSqliteHandle>;
let id: number;

beforeEach(() => {
  database = createDatabase(':memory:');
  db = getSqliteHandle(database.db);
  id = Number(
    db
      .prepare(
        `INSERT INTO integration_instances(type, name, public_config) VALUES('openwrt', 'Router', '{}')`,
      )
      .run().lastInsertRowid,
  );
  setTrafficRecording(db, collects, id, { recording: true, erase: false });
});
afterEach(() => database.close());

/** A sample `minutes` after the start, with `rx` bytes counted on `eth1` by both interfaces. */
function sample(
  minutes: number,
  rx: number,
  { uptime = 10_000 + minutes * 60, device = 'eth1', tx = 0 } = {},
): NetworkCountersSample {
  const shared = { device, rxBytes: rx, txBytes: tx };
  return {
    observedAt: START + minutes * MINUTE,
    uptimeSeconds: uptime,
    interfaces: [
      { name: 'wan', upSeconds: uptime - 10, ...shared },
      { name: 'wan6', upSeconds: null, ...shared },
    ],
  };
}
const record = (...args: Parameters<typeof sample>) => recordTrafficSample(db, id, sample(...args));
const history = (now: number, period: '1h' | '24h' | '7d' | '90d' = '1h') =>
  trafficHistory(db, id, 'eth1', period, now);
const rows = () =>
  db
    .prepare(
      'SELECT resolution, start_at, rx_bytes, tx_bytes, covered_ms FROM network_traffic_buckets ORDER BY resolution, start_at',
    )
    .all();
const measured = (now: number) =>
  history(now)
    .points.filter((point) => point.coveredMs > 0)
    .map((point) => point.rxBytes);
const skipped = () => listTrafficSources(db, collects)[0]!.devices[0]!.skipped;

it('measures nothing from one sample, then adds each window once to every bucket size', () => {
  record(0, 1000);
  expect(rows()).toEqual([]);
  expect(history(START).rxBytes).toBeNull();
  record(1, 7000);
  // Two logical interfaces share the device: its bytes are counted once.
  const at = START + MINUTE;
  expect(rows()).toEqual([
    { resolution: 60, start_at: at, rx_bytes: 6000, tx_bytes: 0, covered_ms: MINUTE },
    { resolution: 300, start_at: START, rx_bytes: 6000, tx_bytes: 0, covered_ms: MINUTE },
    { resolution: 3600, start_at: START, rx_bytes: 6000, tx_bytes: 0, covered_ms: MINUTE },
  ]);
  // A measured zero is kept as zero, and the rest of the hour as unknown.
  const read = history(at);
  expect(read).toMatchObject({ rxBytes: 6000, txBytes: 0, coveredMs: MINUTE, stepMs: MINUTE });
  expect(read.points).toHaveLength(60);
  expect(read.points.at(-1)).toEqual({ at, rxBytes: 6000, txBytes: 0, coveredMs: MINUTE });
  expect(read.points.at(-2)).toEqual({ at: START, rxBytes: null, txBytes: null, coveredMs: 0 });
  expect(listTrafficSources(db, collects)[0]!.devices).toEqual([
    { device: 'eth1', names: ['wan', 'wan6'], skipped: null },
  ]);
});

it('ignores a repeated or late sample and starts over when the clock goes far back', () => {
  record(0, 1000);
  record(1, 2000);
  const before = rows();
  expect(record(1, 2000)).toBe('duplicate');
  expect(record(0, 1000)).toBe('duplicate');
  expect(rows()).toEqual(before);
  // Comparing the next one with the later sample, not with the repeated one.
  record(2, 2500);
  expect(measured(START + 2 * MINUTE)).toEqual([1000, 500]);
  expect(record(-30, 3000)).toBe('stored');
  record(-29, 3300);
  expect(history(START + 2 * MINUTE).rxBytes).toBe(1800);
});

it('adds nothing across a counter reset, a restart, a new device or a gap, and says why', () => {
  record(0, 5000);
  record(1, 100);
  expect(skipped()).toBe('reset');
  record(2, 300);
  record(3, 9000, { uptime: 20 });
  expect(skipped()).toBe('restarted');
  record(4, 9100, { uptime: 80 });
  record(5, 9200, { uptime: 140, device: 'eth2' });
  record(8, 99_000, { uptime: 320, device: 'eth2' });
  expect(listTrafficSources(db, collects)[0]!.devices).toEqual([
    { device: 'eth2', names: ['wan', 'wan6'], skipped: 'gap' },
    { device: 'eth1', names: [], skipped: null },
  ]);
  record(9, 99_500, { uptime: 380, device: 'eth2' });
  expect(measured(START + 9 * MINUTE)).toEqual([200, 100]);
  expect(trafficHistory(db, id, 'eth2', '1h', START + 9 * MINUTE).rxBytes).toBe(500);
});

it('adds nothing when another router answers at the same address, then measures that one', () => {
  record(0, 1_000_000, { uptime: 100_000 });
  // Same names, larger counters, up for much longer than the minute that passed.
  record(1, 50_000_000, { uptime: 2_000_000 });
  expect(rows()).toEqual([]);
  expect(skipped()).toBe('uptime-mismatch');
  record(2, 50_000_600, { uptime: 2_000_060 });
  expect(history(START + 2 * MINUTE).rxBytes).toBe(600);
});

it('draws the seven days from the five-minute buckets, so a gap inside an hour shows', () => {
  record(0, 0);
  for (let i = 1; i <= 15; i += 1) record(i, i * 10);
  // Half an hour with no reading, then measured again within the same hour.
  for (let i = 45; i <= 50; i += 1) record(i, i * 10);
  const read = history(START + 50 * MINUTE, '7d');
  expect(read.stepMs).toBe(15 * MINUTE);
  expect(read.points).toHaveLength(7 * 96);
  expect(read.points.slice(-3).map((point) => point.rxBytes)).toEqual([10, null, 50]);
  expect(read.rxBytes).toBe(200);
});

it('compares nothing across a stop or an edited connection, and keeps what was recorded', () => {
  record(0, 1000);
  record(1, 2000);
  breakPairing(db, id);
  record(2, 50_000);
  setTrafficRecording(db, collects, id, { recording: false, erase: false });
  expect(record(3, 60_000)).toBe('disabled');
  setTrafficRecording(db, collects, id, { recording: true, erase: false });
  record(4, 70_000);
  expect(history(START + 4 * MINUTE).rxBytes).toBe(1000);
  setTrafficRecording(db, collects, id, { recording: true, erase: true });
  expect(rows()).toEqual([]);
});

it('aligns buckets in UTC whatever the time zone, across midnight and a clock change', () => {
  const zone = process.env.TZ;
  try {
    // New York springs forward at 2026-03-08T07:00:00Z; the day changes at 05:00 UTC there.
    const forward = Date.UTC(2026, 2, 8, 6, 59);
    const read = (tz: string) => {
      process.env.TZ = tz;
      db.exec(
        'DELETE FROM network_traffic_buckets; UPDATE network_traffic_sources SET sample=NULL',
      );
      for (let i = 0; i < 5; i += 1)
        recordTrafficSample(db, id, {
          ...sample(0, 1000 * i),
          observedAt: forward + i * MINUTE,
          uptimeSeconds: 1000 + i * 60,
          interfaces: [
            { name: 'wan', device: 'eth1', upSeconds: null, rxBytes: 1000 * i, txBytes: 0 },
          ],
        });
      return { rows: rows(), day: history(forward + 4 * MINUTE, '24h') };
    };
    const utc = read('UTC');
    expect(read('America/New_York')).toEqual(utc);
    expect(read('Asia/Kathmandu')).toEqual(utc);
    expect(utc.day.rxBytes).toBe(4000);
    expect(utc.day.points).toHaveLength(96);
    const starts = utc.day.points.map((point) => point.at);
    expect(
      starts.every((at, index) => index === 0 || at === starts[index - 1]! + 15 * MINUTE),
    ).toBe(true);
  } finally {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  }
});

const sizes = (now: number) => {
  expect(purgeTraffic(db, now)).toBe(false);
  return rows().map((row) => row.resolution);
};

it('keeps one-minute buckets a day, five-minute ones a week and hourly ones ninety days', () => {
  record(0, 1000);
  record(1, 2000);
  const at = START + MINUTE;
  expect(sizes(at + DAY - MINUTE)).toEqual([60, 300, 3600]);
  expect(sizes(at + DAY + MINUTE)).toEqual([300, 3600]);
  expect(sizes(START + 7 * DAY + MINUTE)).toEqual([3600]);
  expect(history(START + 89 * DAY, '90d').rxBytes).toBe(1000);
  expect(sizes(START + 90 * DAY + MINUTE)).toEqual([]);
});

it('expires in bounded batches', () => {
  record(0, 0);
  for (let i = 1; i <= 30; i += 1) record(i, i * 10);
  const before = rows().length;
  expect(purgeTraffic(db, START + 100 * DAY, 10)).toBe(true);
  expect(rows()).toHaveLength(before - 10);
  while (purgeTraffic(db, START + 100 * DAY, 10));
  expect(rows()).toEqual([]);
});

it('removes the history with its connection', () => {
  record(0, 1000);
  record(1, 2000);
  db.prepare('DELETE FROM integration_instances WHERE id = ?').run(id);
  expect(rows()).toEqual([]);
  expect(db.prepare('SELECT count(*) AS n FROM network_traffic_sources').get()).toEqual({ n: 0 });
});

const many = (minutes: number): NetworkCountersSample => ({
  observedAt: START + minutes * MINUTE,
  uptimeSeconds: 1000 + minutes * 60,
  interfaces: [
    ...Array.from({ length: 20 }, (_, i) => ({ name: `lan${i}`, device: `br${i}` })),
    { name: 'wan', device: 'eth1' },
  ].map((item) => Object.assign(item, { upSeconds: null, rxBytes: minutes * 10, txBytes: 0 })),
});

it('keeps at most sixteen devices of a source, the WAN ones first', () => {
  recordTrafficSample(db, id, many(0));
  recordTrafficSample(db, id, many(1));
  const devices = db
    .prepare('SELECT DISTINCT device FROM network_traffic_buckets')
    .all()
    .map((row) => row.device);
  expect(devices).toHaveLength(16);
  expect(devices).toContain('eth1');
  expect(listTrafficSources(db, collects)[0]!.truncated).toBe(true);
});

const opnsenseSample = (minutes: number): NetworkCountersSample => ({
  observedAt: START + (minutes + 2) * MINUTE,
  uptimeSeconds: 1000 + (minutes + 2) * 60,
  interfaces: [
    ...Array.from({ length: 17 }, (_, i) => ({
      name: `VLAN${i + 1}`,
      device: `igb0_vlan${i + 1}`,
    })),
    { name: 'WAN', device: 'pppoe0' },
  ].map((item) => Object.assign(item, { upSeconds: null, rxBytes: minutes * 10, txBytes: 0 })),
});

it('prioritizes WAN case-insensitively and marks truncation only when devices are cut', () => {
  record(0, 100);
  expect(listTrafficSources(db, collects)[0]!.truncated).toBe(false);
  recordTrafficSample(db, id, opnsenseSample(0));
  const listed = listTrafficSources(db, collects)[0]!;
  expect(listed.devices).toHaveLength(16);
  expect(listed.devices.some((d) => d.device === 'pppoe0' && d.names.includes('WAN'))).toBe(true);
  expect(listed.truncated).toBe(true);
});
