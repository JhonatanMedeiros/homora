import { describe, expect, it } from 'vitest';
import { compareNetworkCounters, type NetworkCountersSample } from './network-counters.js';

const wan = { name: 'wan', device: 'eth1', upSeconds: 1000, rxBytes: 5000, txBytes: 700 };
const first: NetworkCountersSample = {
  observedAt: 1_000_000,
  uptimeSeconds: 2000,
  interfaces: [wan],
};
/** Sixty seconds later, with everything counting normally. */
const next = (
  more: Partial<typeof wan> = {},
  sample: Partial<NetworkCountersSample> = {},
): NetworkCountersSample => ({
  observedAt: first.observedAt + 60_000,
  uptimeSeconds: 2060,
  interfaces: [{ ...wan, upSeconds: 1060, rxBytes: 8000, txBytes: 700, ...more }],
  ...sample,
});
const compare = (current: NetworkCountersSample, previous = first) =>
  compareNetworkCounters(previous, current, 120_000)[0];

describe('two samples of interface counters', () => {
  it('gives bytes over a window, never a rate, and keeps a measured zero', () => {
    expect(compare(next())).toEqual({
      name: 'wan',
      device: 'eth1',
      status: 'ok',
      rxBytes: 3000,
      txBytes: 0,
      windowMs: 60_000,
    });
  });

  it.each([
    ['the router restarted', next({ rxBytes: 9000 }, { uptimeSeconds: 30 }), 'restarted'],
    ['a restart outran the old uptime', next({}, { uptimeSeconds: 2001 }), 'restarted'],
    ['a counter went back', next({ rxBytes: 10 }), 'reset'],
    ['the interface came up again', next({ upSeconds: 5, rxBytes: 9000 }), 'reset'],
    ['another device took the name', next({ device: 'eth2' }), 'device-changed'],
    ['the uptime is unknown', next({}, { uptimeSeconds: null }), 'unverifiable'],
    ['the window is too long', next({}, { observedAt: first.observedAt + 121_000 }), 'gap'],
    ['the samples are out of order', next({}, { observedAt: first.observedAt }), 'gap'],
    ['the interface is new', next({ name: 'wwan' }), 'new'],
  ])('gives no bytes when %s', (_label, current, status) => {
    const result = compare(current);
    expect(result).toMatchObject({ status });
    expect(result).not.toHaveProperty('rxBytes');
  });
});
