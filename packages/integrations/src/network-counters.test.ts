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
      names: ['wan'],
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
    // Another router at the same address: up far longer than one window explains.
    [
      'the uptime jumped ahead',
      next({ upSeconds: 2_000_000, rxBytes: 50_000_000 }, { uptimeSeconds: 2_000_000 }),
      'uptime-mismatch',
    ],
    ['a counter went back', next({ rxBytes: 10 }), 'reset'],
    ['the interface came up again', next({ upSeconds: 5, rxBytes: 9000 }), 'reset'],
    ['another device took the name', next({ device: 'eth2' }), 'device-changed'],
    ['the uptime is unknown', next({}, { uptimeSeconds: null }), 'unverifiable'],
    ['the window is too long', next({}, { observedAt: first.observedAt + 121_000 }), 'gap'],
    ['the samples are out of order', next({}, { observedAt: first.observedAt }), 'gap'],
    ['the device is new', next({ name: 'wwan', device: 'usb0' }), 'new'],
  ])('gives no bytes when %s', (_label, current, status) => {
    const result = compare(current);
    expect(result).toMatchObject({ status });
    expect(result).not.toHaveProperty('rxBytes');
  });
});

describe('logical interfaces that share one device', () => {
  const wan6 = { ...wan, name: 'wan6', upSeconds: null };
  const shared: NetworkCountersSample = { ...first, interfaces: [wan, wan6] };
  const later = (wanUp: number, rxBytes: number): NetworkCountersSample => ({
    observedAt: first.observedAt + 60_000,
    uptimeSeconds: 2060,
    interfaces: [
      { ...wan, upSeconds: wanUp, rxBytes },
      { ...wan6, rxBytes },
    ],
  });

  it('counts the device once', () => {
    expect(compareNetworkCounters(shared, later(1060, 8000), 120_000)).toEqual([
      {
        device: 'eth1',
        names: ['wan', 'wan6'],
        status: 'ok',
        rxBytes: 3000,
        txBytes: 0,
        windowMs: 60_000,
      },
    ]);
  });

  it('discards the device when any of its interfaces saw a reset, whatever the order', () => {
    // wan came up again and its counter already passed the old value; wan6, down, saw nothing.
    const current = later(5, 9000);
    const [ipv4, ipv6] = current.interfaces;
    for (const interfaces of [
      [ipv4!, ipv6!],
      [ipv6!, ipv4!],
    ]) {
      const result = compareNetworkCounters(shared, { ...current, interfaces }, 120_000);
      expect(result).toEqual([{ device: 'eth1', names: ['wan', 'wan6'], status: 'reset' }]);
    }
  });

  it('discards the device when an interface that was down came up during the window', () => {
    const down: NetworkCountersSample = { ...first, interfaces: [{ ...wan, upSeconds: null }] };
    expect(compare(next({ upSeconds: 5, rxBytes: 9000 }), down)).toMatchObject({
      status: 'reset',
    });
  });
});
