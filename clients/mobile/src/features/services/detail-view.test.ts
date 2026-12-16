import assert from 'node:assert/strict';
import { test } from 'node:test';
import { translator } from '../../i18n/messages.ts';
import {
  availabilitySummary,
  duration,
  latencyPath,
  serviceId,
  sameLinkPairing,
} from './detail-view.ts';

const t = translator('en-US');
const minute = 60_000;

test('takes only a positive whole number from a link', () => {
  assert.equal(serviceId('12'), 12);
  for (const value of ['0', '-1', '1.5', '1e3', 'a', '', undefined, ['1']])
    assert.equal(serviceId(value), null);
});

test('says how long an outage lasted', () => {
  assert.equal(duration(10_000, t), '1 min');
  assert.equal(duration(45 * minute, t), '45 min');
  assert.equal(duration(200 * minute, t), '3 h 20 min');
  assert.equal(duration(52 * 60 * minute, t), '2 d 4 h');
});

test('puts the availability bars into words', () => {
  const slots = (['up', 'partial', 'down', 'unknown'] as const).map((status) => ({
    status,
    latencyMs: null,
  }));
  assert.equal(availabilitySummary(slots, t), '2 of 4 periods with failures, 1 without data');
});

test('breaks the latency line where there is no measurement', () => {
  const slots = [10, 20, null, 20].map((latencyMs) => ({ status: 'up' as const, latencyMs }));
  assert.equal(latencyPath(slots, 40, 20), 'M0 10L10 10L10 0L20 0M30 0L40 0');
  assert.equal(latencyPath([], 40, 20), '');
});

test('follows a link only for the pairing it names', () => {
  // No pairing in the link, or none on this phone.
  const [none]: string[] = [];
  assert.equal(sameLinkPairing(none, 'a'), true);
  assert.equal(sameLinkPairing('a', 'a'), true);
  assert.equal(sameLinkPairing('b', 'a'), false);
  assert.equal(sameLinkPairing(['a', 'b'], 'a'), false);
  assert.equal(sameLinkPairing('a', none), false);
});
