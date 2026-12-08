import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DeviceCapacityItem } from '@homora/device-contract';
import { capacityAnswerStale, capacityState } from './capacity.ts';

const item: DeviceCapacityItem = {
  id: 'd7fe67be-c101-4358-9e02-8b5a30a49c0d',
  name: 'Disk',
  metric: 'disk',
  freshness: 'fresh',
  severity: 'critical',
  percent: 95,
  observedAt: '2026-01-01T00:00:00Z',
};
test('never presents cached or missing data as a current recovery', () => {
  assert.equal(capacityState(item, false), 'capacityCritical');
  assert.equal(capacityState(item, true), 'capacityStale');
  assert.equal(
    capacityState({ ...item, freshness: 'unavailable', severity: 'normal' }, false),
    'capacityUnavailable',
  );
  assert.equal(capacityState({ ...item, severity: null }, false), 'capacityNoRule');
});

test('marks old or invalid cached server answers stale', () => {
  assert.equal(
    capacityAnswerStale('2026-01-01T00:00:00Z', Date.parse('2026-01-01T00:01:00Z'), false),
    true,
  );
  assert.equal(capacityAnswerStale('invalid', 0, false), true);
  assert.equal(
    capacityAnswerStale('2026-01-01T00:00:00Z', Date.parse('2026-01-01T00:00:30Z'), false),
    false,
  );
});
