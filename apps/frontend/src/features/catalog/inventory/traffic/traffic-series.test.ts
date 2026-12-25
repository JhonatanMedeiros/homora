import { expect, it } from 'vitest';
import type { TrafficHistory } from '@homora/contracts';
import { barsOf, coveredShare, gapsOf, isWan, latestOf } from './traffic-series';

const minute = 60_000;

/** One point a minute; `null` is a minute nobody measured. */
function history(values: readonly (number | null)[], to = values.length * minute): TrafficHistory {
  const points = values.map((value, index) => ({
    at: index * minute,
    rxBytes: value,
    txBytes: value,
    coveredMs: value === null ? 0 : minute,
  }));
  return {
    period: '1h',
    from: 0,
    to,
    stepMs: minute,
    points,
    rxBytes: null,
    txBytes: null,
    coveredMs: points.reduce((sum, point) => sum + point.coveredMs, 0),
  };
}

it('counts each stretch without a measurement once, and adds up how long they are', () => {
  expect(gapsOf(history([null, null, 1, null, 1, 0]))).toEqual({ count: 2, ms: 3 * minute });
  expect(gapsOf(history([0, 1]))).toEqual({ count: 0, ms: 0 });
});

it('does not take the step under way with nothing yet for a hole', () => {
  const running = history([1, 1, null], 2 * minute + 1);
  expect(gapsOf(running)).toEqual({ count: 0, ms: 0 });
  expect(barsOf(running)).toHaveLength(2);
});

it('keeps an unmeasured minute apart from a measured zero, and finds the latest measured one', () => {
  const bars = barsOf(history([7_500_000, 0, null]));
  expect(bars.map((bar) => bar.down)).toEqual([1_000_000, 0, null]);
  expect(latestOf(bars)).toEqual({ at: minute, down: 0, up: 0 });
  expect(latestOf(barsOf(history([null])))).toBeUndefined();
});

it('never rounds a period with a hole up to wholly measured', () => {
  const almost = { ...history([]), from: 0, to: 1000, coveredMs: 999 };
  expect(coveredShare(almost)).toBe(0.99);
  expect(coveredShare({ ...almost, coveredMs: 1000 })).toBe(1);
});

it.each([
  ['wan', true],
  ['wan6', true],
  ['wanb', true],
  ['wan_2', true],
  ['wanted', false],
  ['lan', false],
])('takes %s for an internet interface: %s', (name, expected) => {
  expect(isWan({ device: 'eth1', names: [name], skipped: null })).toBe(expected);
});
