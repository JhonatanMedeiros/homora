import { describe, expect, it } from 'vitest';
import { deviceNetwork, type ReferenceSample } from './network.js';

const at = Date.UTC(2026, 0, 1);
const sample = (change: Partial<ReferenceSample> = {}): ReferenceSample => ({
  kind: 'external',
  state: 'ok',
  stale: false,
  checkedAt: at,
  downSince: null,
  ...change,
});
const only = (...samples: ReferenceSample[]) => deviceNetwork(samples).links[0]!;

describe('device network summary', () => {
  it('sends nothing for a kind without a reference', () => {
    expect(deviceNetwork([]).links).toEqual([]);
    expect(deviceNetwork([sample({ kind: 'local' })]).links.map((link) => link.kind)).toEqual([
      'local',
    ]);
  });

  it('calls a kind down only when every reference of it fails now', () => {
    const down = sample({ state: 'down', downSince: at - 1000 });
    expect(only(down, down).state).toBe('down');
    expect(only(down, sample()).state).toBe('attention');
    expect(only(down, sample({ state: 'unknown' })).state).toBe('attention');
    expect(only(down, sample({ state: 'down', stale: true })).state).toBe('attention');
  });

  it('says since when all of them fail, and nothing when an incident is missing', () => {
    const first = sample({ state: 'down', downSince: at - 5000 });
    const last = sample({ state: 'down', downSince: at - 1000 });
    expect(only(first, last).downSince).toBe(new Date(at - 1000).toISOString());
    expect(only(first, sample({ state: 'down' })).downSince).toBeNull();
    expect(only(first, sample()).downSince).toBeNull();
  });

  it('never reads an old, missing or blocked answer as healthy', () => {
    for (const change of [
      { stale: true },
      { checkedAt: null },
      { state: 'unknown' as const },
      { state: 'blocked' as const },
    ])
      expect(only(sample(change))).toMatchObject({ state: 'unknown' });
    expect(only(sample({ stale: true }))).toMatchObject({ answering: 0, stale: true });
  });

  it('does not say a kind answers while one of its references has no current answer', () => {
    for (const change of [
      { stale: true },
      { checkedAt: null },
      { state: 'unknown' as const },
      { state: 'blocked' as const },
    ])
      expect(only(sample(), sample(change))).toMatchObject({
        state: 'unknown',
        total: 2,
        answering: 1,
      });
  });

  it('counts a slow answer as answering, and leaves maintenance out of the judgement', () => {
    expect(only(sample({ state: 'degraded' }))).toMatchObject({
      state: 'attention',
      answering: 1,
    });
    expect(only(sample(), sample({ state: 'maintenance', stale: true }))).toMatchObject({
      state: 'ok',
      total: 2,
      answering: 1,
      stale: false,
    });
    expect(only(sample({ state: 'maintenance' })).state).toBe('maintenance');
  });
});
