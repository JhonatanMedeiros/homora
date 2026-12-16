import { describe, expect, it } from 'vitest';
import type { LatencySeries } from '@homora/shared';
import { deltaPoints } from '../uptime/uptime-view';
import {
  heatDays,
  heatLevel,
  heatUptime,
  latencyGeometry,
  longestClean,
  niceMax,
  reasonShares,
} from './detail-view';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

describe('niceMax', () => {
  it('rounds up to 1, 2 or 5 times a power of ten', () => {
    expect([
      niceMax(0),
      niceMax(42),
      niceMax(130),
      niceMax(900),
      niceMax(1500),
      niceMax(2001),
    ]).toEqual([100, 50, 200, 1000, 2000, 5000]);
  });
});

describe('latencyGeometry', () => {
  const series: LatencySeries = {
    range: '24h',
    bucketMs: HOUR,
    start: 0,
    p50: 100,
    p95: 900,
    max: 900,
    points: Array.from({ length: 24 }, (_, i) => ({
      start: i * HOUR,
      p50: i === 5 ? null : 100,
      p95: i === 5 ? null : 900,
      max: 900,
      checks: i === 5 ? 0 : 10,
    })),
  };
  it('scales to a round top, draws the limit and shades incidents', () => {
    const geometry = latencyGeometry(
      series,
      [
        { startedAt: 20 * HOUR, endedAt: null },
        { startedAt: -5 * HOUR, endedAt: -1 * HOUR },
      ],
      800,
      24 * HOUR,
    );
    expect(geometry.maxMs).toBe(1000);
    expect(geometry.thresholdY).not.toBeNull();
    // The period without checks stays a gap.
    expect(geometry.bars.map((bar) => bar.index)).not.toContain(5);
    expect(geometry.bars).toHaveLength(23);
    expect(geometry.incidents).toHaveLength(1);
    expect(geometry.incidents[0]?.x).toBeGreaterThan(900);
    expect(geometry.axis).toHaveLength(5);
  });
  it('marks only the part of a range that is above the limit', () => {
    const [atHalf, below, atPeak, unset] = [500, 50, 900, null].map(
      (limit) => latencyGeometry(series, [], limit, 24 * HOUR).bars[0]!,
    );
    // Median 100 ms and p95 900 ms: the highlight starts at the limit, or at the median above it.
    expect(atHalf!.overY).toBeGreaterThan(atHalf!.p95Y);
    expect(atHalf!.overY).toBeLessThan(atHalf!.p50Y);
    expect(atHalf!.medianOver).toBe(false);
    expect(below!.overY).toBe(below!.p50Y);
    expect(below!.medianOver).toBe(true);
    expect(atPeak!.overY).toBeNull();
    expect(unset!.overY).toBeNull();
  });
  it('leaves the limit out when it would flatten the lines', () => {
    expect(latencyGeometry(series, [], 60_000, 24 * HOUR).thresholdY).toBeNull();
    expect(latencyGeometry(series, [], null, 24 * HOUR).thresholdY).toBeNull();
  });
});

describe('heat map', () => {
  it('maps availability to levels', () => {
    expect([null, 100, 99.7, 99, 97].map((v) => heatLevel(v))).toEqual([
      'none',
      'full',
      'high',
      'warn',
      'down',
    ]);
  });
  it('groups hourly rows into local days ending today', () => {
    const now = new Date(2026, 10, 12, 15).getTime();
    const day = new Date(2026, 10, 11).getTime();
    const days = heatDays(
      [
        { hour: day + 2 * HOUR, up: 90, down: 0, unknown: 0 },
        { hour: day + 3 * HOUR, up: 6, down: 4, unknown: 0 },
        { hour: now - HOUR, up: 1, down: 1, unknown: 0 },
      ],
      now,
    );
    expect(days).toHaveLength(91);
    expect(days.at(-1)?.date.getDate()).toBe(12);
    expect(days.at(-2)).toMatchObject({ pct: 96, level: 'down' });
    expect(days.at(-1)?.pct).toBe(50);
    expect(days[0]?.level).toBe('none');
    expect(heatUptime([{ hour: 0, up: 99, down: 1, unknown: 0 }])).toBe(99);
    expect(heatUptime([{ hour: 0, up: 2, down: 1, unknown: 0 }])).toBeNull();
  });
});

describe('reasonShares', () => {
  it('turns counts into percentages', () => {
    expect(
      reasonShares([
        { reason: 'error-status', httpStatus: 502, count: 3 },
        { reason: 'no-response', httpStatus: null, count: 1 },
      ]).map((s) => [s.key, s.pct]),
    ).toEqual([
      ['error-status:502', 75],
      ['no-response:', 25],
    ]);
    expect(reasonShares([])).toEqual([]);
  });
});

describe('longestClean', () => {
  it('finds the longest gap and the current one, counting an open incident up to now', () => {
    const now = 30 * DAY;
    expect(
      longestClean(
        [
          { startedAt: 10 * DAY, endedAt: 10 * DAY + HOUR },
          { startedAt: 29 * DAY, endedAt: null },
        ],
        0,
        now,
      ),
    ).toEqual({ longest: 19 * DAY - HOUR, current: 0 });
    expect(longestClean([], 5 * DAY, now)).toEqual({ longest: 25 * DAY, current: 25 * DAY });
  });
});

describe('deltaPoints', () => {
  it('is the difference in points or null', () => {
    expect(deltaPoints(99.31, 99.51)).toBe(-0.2);
    expect(deltaPoints(null, 99)).toBeNull();
    expect(deltaPoints(99, null)).toBeNull();
    expect(deltaPoints(99)).toBeNull();
  });
});
