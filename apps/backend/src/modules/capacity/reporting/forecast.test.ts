import { expect, it } from 'vitest';
import { forecastCapacity, type CapacityForecast, type ForecastPoint } from './forecast.js';
const DAY = 86_400_000;
const samples = (count: number, value: (i: number) => number): ForecastPoint[] =>
  Array.from({ length: count }, (_, i) => ({
    startAt: i * DAY,
    count: 24,
    expected: 24,
    usedSum: value(i) * 24,
    minTotal: 100,
    maxTotal: 100,
  }));
function estimated(result: CapacityForecast) {
  expect(result.status).toBe('estimated');
  if (result.status !== 'estimated') throw new Error('Expected an estimate');
  return result;
}
const reset = (i: number) => (i < 20 ? 60 : 10);
const withoutGap = (_: ForecastPoint, i: number) => i < 15 || i > 18;
const weeklyTrend = (i: number) =>
  35 + i * 0.7 + 2 * Math.sin((2 * Math.PI * i) / 7) + (i === 20 ? 8 : 0);
const drop = (i: number) => (i < 30 ? 60 + i * 0.5 : 20 + i * 0.5);

it('estimates a rising disk trend with an explicit uncertainty range', () => {
  const result = estimated(
    forecastCapacity(
      'disk',
      samples(30, (i) => 50 + i),
      30 * DAY,
    ),
  );
  expect(result.slopePerDay).toBe(1);
  expect(result.estimateAt).toBe(51 * DAY);
  expect(result.lowerAt).toBeLessThan(result.estimateAt);
  expect(result.upperAt).toBeGreaterThan(result.estimateAt);
  expect(result.coverage).toBe(1);
});
it('withholds predictions for short, stale, volatile, resized and non-growing data', () => {
  expect(
    forecastCapacity(
      'disk',
      samples(13, (i) => i),
      13 * DAY,
    ),
  ).toMatchObject({ reason: 'insufficient' });
  expect(
    forecastCapacity(
      'memory',
      samples(30, (i) => i),
      30 * DAY,
    ),
  ).toMatchObject({ reason: 'insufficient' });
  expect(
    forecastCapacity(
      'disk',
      samples(30, () => 50),
      30 * DAY,
    ),
  ).toMatchObject({ reason: 'no-growth' });
  expect(
    forecastCapacity(
      'disk',
      samples(30, (i) => i),
      33 * DAY,
    ),
  ).toMatchObject({ reason: 'stale' });
  const resized = samples(30, (i) => i);
  resized[20]!.maxTotal = 200;
  expect(forecastCapacity('disk', resized, 30 * DAY)).toMatchObject({ reason: 'resized' });
  expect(forecastCapacity('disk', samples(30, reset), 30 * DAY)).toMatchObject({ reason: 'reset' });
  const gaps = samples(30, (i) => i).filter((point, index) => withoutGap(point, index));
  expect(forecastCapacity('disk', gaps, 30 * DAY)).toMatchObject({ reason: 'insufficient' });
});

it('backtests a rising trend with weekly variation and a single outlier', () => {
  const history = samples(60, weeklyTrend);
  const results = [30, 35, 40, 45, 50].map((end) =>
    estimated(forecastCapacity('disk', history.slice(0, end), end * DAY)),
  );
  for (const result of results) {
    // The true baseline reaches capacity at day 92.9; variation shifts the actual crossing.
    expect(result.estimateAt / DAY).toBeGreaterThan(85);
    expect(result.estimateAt / DAY).toBeLessThan(100);
    expect(result.lowerAt).toBeLessThan(result.upperAt);
  }
});

it('does not extrapolate through a large drop or a capacity resize', () => {
  const dropped = samples(40, drop);
  expect(forecastCapacity('disk', dropped, 40 * DAY)).toMatchObject({ reason: 'reset' });
  const resized = samples(40, (i) => 20 + i);
  for (const day of resized.slice(30)) {
    day.minTotal = 200;
    day.maxTotal = 200;
  }
  expect(forecastCapacity('disk', resized, 40 * DAY)).toMatchObject({ reason: 'resized' });
});
