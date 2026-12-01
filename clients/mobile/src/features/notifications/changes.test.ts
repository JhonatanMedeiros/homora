import assert from 'node:assert/strict';
import { test } from 'node:test';
import { translator } from '../../i18n/messages.ts';
import { service } from '../services/test-status.ts';
import { parseWatched, serviceChanges, type Watched } from './changes.ts';
import { noticesFor, SEPARATE_LIMIT } from './notices.ts';

const URL = 'https://homora.example.com';
const down = (id: number, extra = {}) => service(id, { status: 'unavailable', ...extra });
const seen = (...ids: number[]): Watched => ({ url: URL, down: ids });
const kinds = (result: ReturnType<typeof serviceChanges>) =>
  result.changes.map((change) => `${change.kind} ${change.service.id}`);

test('only records the first look at a server', () => {
  for (const before of [null, { url: 'https://other.example.com', down: [] }]) {
    const result = serviceChanges(before, URL, [down(1), service(2)]);
    assert.deepEqual([kinds(result), result.seen], [[], seen(1)]);
  }
});

test('tells what went down and what came back, once', () => {
  const first = serviceChanges(seen(2), URL, [down(1), service(2), service(3)]);
  assert.deepEqual(kinds(first), ['down 1', 'up 2']);
  const again = serviceChanges(first.seen, URL, [down(1), service(2), service(3)]);
  assert.deepEqual(kinds(again), []);
});

test('says nothing about unknown states and maintenance', () => {
  const unknown = serviceChanges(seen(1), URL, [
    service(1, { status: 'unknown' }),
    service(2, { status: 'unknown' }),
  ]);
  assert.deepEqual([kinds(unknown), unknown.seen], [[], seen(1)]);
  const planned = serviceChanges(seen(1), URL, [
    service(1, { maintenance: true }),
    down(2, { maintenance: true }),
  ]);
  assert.deepEqual([kinds(planned), planned.seen], [[], seen()]);
});

test('reads only a complete record', () => {
  assert.deepEqual(parseWatched(JSON.stringify(seen(1, 2))), seen(1, 2));
  for (const text of [null, '', '{', 'null', '{"url":1,"down":[]}', '{"url":"x"}'])
    assert.equal(parseWatched(text), null, String(text));
});

const t = translator('en-US');
const notices = (count: number) =>
  noticesFor(
    Array.from({ length: count }, (_, index) => ({
      kind: index === 0 ? ('up' as const) : ('down' as const),
      service: down(index + 1, { downSince: '2026-01-01T10:00:00.000Z' }),
    })),
    t,
    () => '10:00',
  );

test('writes one notice per service, replaced by its recovery', () => {
  assert.deepEqual(notices(2), [
    { id: 'service-1', title: 'Service 1 is back online', body: '', serviceId: 1 },
    { id: 'service-2', title: 'Service 2 is offline', body: 'Since 10:00', serviceId: 2 },
  ]);
});

test('gathers many changes in one notice', () => {
  const [summary, ...rest] = notices(SEPARATE_LIMIT + 1);
  assert.equal(rest.length, 0);
  assert.equal(summary?.title, '4 offline, 1 back online');
  assert.equal(summary?.serviceId, null);
});
