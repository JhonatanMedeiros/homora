import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DeviceHost } from '@homora/device-contract';
import { meters, size } from './meters.ts';

const host: DeviceHost = {
  name: 'node-01',
  source: 'Virtualization',
  status: 'online',
  cpu: 0,
  memory: { used: 95, total: 100 },
  disk: null,
};

test('draws only what is known and marks high use', () => {
  assert.deepEqual(meters(host), [
    { kind: 'cpu', percent: 0, high: false, usage: null },
    { kind: 'memory', percent: 95, high: true, usage: host.memory },
  ]);
  assert.deepEqual(meters({ ...host, cpu: null, memory: null }), []);
});

test('writes sizes in the unit that fits', () => {
  assert.equal(size(0, 'en-US'), '0 B');
  assert.equal(size(1536 * 1024 ** 2, 'en-US'), '1.5 GB');
  assert.equal(size(570 * 1024 ** 3, 'pt-BR'), '570 GB');
});
