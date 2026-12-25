import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DeviceNetworkLink } from '@homora/device-contract';
import { networkFacts, networkState } from './summary.ts';

const link = (change: Partial<DeviceNetworkLink> = {}): DeviceNetworkLink => ({
  kind: 'external',
  state: 'ok',
  total: 1,
  answering: 1,
  checkedAt: '2026-01-01T00:00:00.000Z',
  downSince: null,
  stale: false,
  ...change,
});

test('never presents a saved answer as the state now', () => {
  for (const state of ['ok', 'down'] as const)
    assert.deepEqual(networkState(link({ state }), true), { tone: 'unknown', word: 'networkOld' });
});

test('tells an old check from a state that is unknown', () => {
  assert.equal(
    networkState(link({ state: 'unknown', stale: true }), false).word,
    'networkOldCheck',
  );
  assert.equal(networkState(link({ state: 'unknown' }), false).word, 'networkUnknown');
  assert.equal(networkState(link({ state: 'down' }), false).tone, 'down');
});

test('states no count in the present once the answer is saved', () => {
  const lost = link({
    state: 'down',
    answering: 0,
    total: 2,
    downSince: '2026-01-01T00:00:00.000Z',
  });
  assert.deepEqual(networkFacts(lost, false), {
    count: { answering: 0, total: 2 },
    checkedAt: lost.checkedAt,
    downSince: lost.downSince,
  });
  assert.deepEqual(networkFacts(lost, true), {
    count: null,
    checkedAt: lost.checkedAt,
    downSince: null,
  });
});
