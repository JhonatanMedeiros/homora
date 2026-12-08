import { describe, expect, it } from 'vitest';
import {
  capacityFreshness,
  evaluateCapacity,
  validCapacityPolicy,
  type CapacityPolicy,
  type CapacityState,
} from './thresholds.js';

const policy: CapacityPolicy = {
  attention: 80,
  critical: 90,
  attentionRecovery: 75,
  criticalRecovery: 85,
  enterMs: 120,
  recoverMs: 120,
  intervalMs: 60,
};
const initial: CapacityState = { severity: 'normal', lastAt: null, pending: null };
const readings = (state: CapacityState, values: [number, number | null][]) =>
  values.reduce((current, [at, value]) => evaluateCapacity(policy, current, { at, value }), state);

describe('capacity thresholds', () => {
  it('requires continuous evidence and escalates directly to critical', () => {
    expect(
      readings(initial, [
        [0, 91],
        [60, 91],
        [120, 91],
      ]).severity,
    ).toBe('critical');
    expect(
      readings(initial, [
        [0, 91],
        [180, 91],
        [240, 91],
      ]).severity,
    ).toBe('normal');
  });
  it('preserves an incident through unknown data and requires sustained recovery with hysteresis', () => {
    const critical = readings(initial, [
      [0, 91],
      [60, 91],
      [120, 91],
    ]);
    const unknown = readings(critical, [
      [180, null],
      [240, 70],
      [300, 70],
    ]);
    expect(unknown.severity).toBe('critical');
    expect(readings(unknown, [[360, 70]]).severity).toBe('normal');
    expect(
      readings(critical, [
        [180, 88],
        [240, 88],
        [300, 88],
      ]).severity,
    ).toBe('critical');
  });
  it('ignores duplicate or out-of-order samples and rejects invalid rules', () => {
    const state = readings(initial, [[60, 95]]);
    expect(evaluateCapacity(policy, state, { at: 60, value: 0 })).toEqual(state);
    expect(validCapacityPolicy({ ...policy, critical: 70 })).toBe(false);
    expect(() =>
      evaluateCapacity({ ...policy, intervalMs: 0 }, initial, { at: 0, value: 90 }),
    ).toThrow('Invalid capacity policy');
  });
});

it('reports data age separately from the last severity', () => {
  expect(capacityFreshness(null, 240, 60)).toBe('unavailable');
  expect(capacityFreshness(0, 119, 60)).toBe('fresh');
  expect(capacityFreshness(0, 120, 60)).toBe('stale');
  expect(capacityFreshness(0, 240, 60)).toBe('unavailable');
  expect(capacityFreshness(241, 240, 60)).toBe('unavailable');
});
