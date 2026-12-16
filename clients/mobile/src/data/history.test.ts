import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  parseDeviceIncidents,
  parseDeviceServiceDetail,
  parseDeviceStatus,
} from '@homora/device-contract';
import { createHistoryStore } from './history-store.ts';
import { detailKey, isKept, RETENTION_MS, serializeHistory, parseHistory } from './history.ts';

const fixture = (name: string) =>
  JSON.parse(
    readFileSync(
      new URL(`../../../../packages/device-contract/fixtures/${name}.json`, import.meta.url),
      'utf8',
    ),
  ) as unknown;
const status = parseDeviceStatus(fixture('status'))!;
const incidents = parseDeviceIncidents(fixture('incidents'))!;
const detail = parseDeviceServiceDetail(fixture('service-detail'))!;

const HOUR = 3_600_000;
const NOW = Date.parse('2026-12-15T12:00:00.000Z');

const bytes = (history: object) => new TextEncoder().encode(JSON.stringify(history)).byteLength;

/** A store over a file in memory, with a clock the test moves. */
function memory(broken: { write?: boolean; remove?: boolean } = {}) {
  const phone = { text: null as string | null, now: NOW, enabled: true };
  const store = createHistoryStore({
    read: () => phone.text,
    write: (text) => {
      if (broken.write) throw new Error('No space left');
      phone.text = text;
    },
    remove: () => {
      if (broken.remove) throw new Error('Cannot remove');
      phone.text = null;
    },
    enabled: () => phone.enabled,
    now: () => phone.now,
  });
  return { phone, store };
}

test('gives back what was synced after the connection is gone, as old as it was', () => {
  const { phone, store } = memory();
  store.saveStatus('a', status);
  phone.now += HOUR;
  store.saveIncidents('a', incidents);
  phone.now += HOUR;
  const kept = store.load('a');
  assert.deepEqual(kept.status, { at: NOW, value: status });
  assert.equal(kept.incidents!.at, NOW + HOUR);
});

test('keeps an answer for exactly seven days, however often it is read', () => {
  const { phone, store } = memory();
  store.saveStatus('a', status);
  phone.now = NOW + RETENTION_MS;
  assert.ok(store.load('a').status);
  phone.now += 1;
  assert.equal(store.load('a').status, undefined);
  assert.doesNotMatch(phone.text!, /"status"/);
});

test('does not keep longer an answer of a clock that was set back', () => {
  const { phone, store } = memory();
  store.saveStatus('a', status);
  phone.now = NOW - HOUR;
  assert.equal(store.load('a').status, undefined);
});

test('drops the samples older than seven days inside an answer still kept', () => {
  const start = NOW - 7 * 24 * HOUR;
  const week = {
    ...detail,
    range: '7d' as const,
    start: new Date(start).toISOString(),
    slotMs: 24 * HOUR,
    slots: Array.from({ length: 7 }, () => ({ status: 'up' as const, latencyMs: 1 })),
    incidents: [
      { id: 1, startedAt: new Date(start).toISOString(), endedAt: new Date(start + HOUR).toISOString() },
      { id: 2, startedAt: new Date(start).toISOString(), endedAt: null },
    ],
  };
  const { phone, store } = memory();
  store.saveDetail('a', '1:7d', week);
  phone.now = NOW + 2 * 24 * HOUR;
  const { value } = store.load('a').details['1:7d']!;
  assert.equal(value.slots.length, 5);
  assert.equal(value.start, new Date(start + 2 * 24 * HOUR).toISOString());
  assert.deepEqual(
    value.incidents.map(({ id }) => id),
    [2],
  );
});

test('never keeps the thirty days', () => {
  assert.equal(isKept('24h') && isKept('7d'), true);
  assert.equal(isKept('30d'), false);
});

test('shows nothing of another pairing, with the same service ids or the same address', () => {
  const { store } = memory();
  store.saveDetail('a', detailKey(1, '24h'), detail);
  assert.deepEqual(store.load('b').details, {});
  // Reading for another pairing erases nothing of its own accord; switching does.
  assert.ok(store.load('a').details['1:24h']);
  store.keepOnly('b');
  assert.deepEqual(store.load('a').details, {});
});

test('keeps the history of the pairing in use when the app starts', () => {
  const { phone, store } = memory();
  store.saveStatus('a', status);
  store.keepOnly('a');
  assert.ok(store.load('a').status);
  store.keepOnly(null);
  assert.equal(phone.text, null);
});

test('writes nothing and returns nothing once turned off', () => {
  const { phone, store } = memory();
  store.saveStatus('a', status);
  phone.enabled = false;
  assert.equal(store.load('a').status, undefined);
  store.keepOnly('a');
  assert.equal(phone.text, null);
  store.saveStatus('a', status);
  assert.equal(phone.text, null);
});

test('forgets a detail the server no longer has', () => {
  const { store } = memory();
  store.saveDetail('a', '1:24h', detail);
  store.saveDetail('a', '1:24h', null);
  assert.deepEqual(store.load('a').details, {});
});

test('reads a damaged file as empty', () => {
  for (const text of [null, '', '{', 'null', '{"pairing":"a","status":{"at":"x","value":{}}}'])
    assert.equal(parseHistory(text, 'a', NOW).status, undefined, String(text));
});

test('lets the oldest history go first when space runs out, and the status last', () => {
  const full = {
    pairing: 'a',
    status: { at: NOW - 3 * HOUR, value: status },
    incidents: { at: NOW - HOUR, value: incidents },
    details: { old: { at: NOW - 2 * HOUR, value: detail }, new: { at: NOW, value: detail } },
  };
  const without = serializeHistory(full, bytes(full) - 1)!;
  assert.deepEqual(Object.keys((JSON.parse(without) as typeof full).details), ['new']);
  const statusOnly = { pairing: 'a', status: full.status, details: {} };
  assert.equal(serializeHistory(full, bytes(statusOnly)), JSON.stringify(statusOnly));
  assert.equal(serializeHistory(full, 10), null);
});

test('survives a phone without space and a file that cannot be removed', () => {
  assert.doesNotThrow(() => memory({ write: true }).store.saveStatus('a', status));
  const stuck = memory({ remove: true });
  stuck.store.saveStatus('a', status);
  stuck.store.keepOnly('b');
  assert.equal(stuck.phone.text, '');
  assert.equal(stuck.store.load('b').status, undefined);
});
