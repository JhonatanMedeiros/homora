// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import type { LatencySeries } from '@homora/shared';
import { LatencyRangeChart } from './latency-range-chart';

afterEach(cleanup);

const HOUR = 3_600_000;
const point = (index: number, p50: number | null, p95: number | null) => ({
  start: index * HOUR,
  p50,
  p95,
  max: p95,
  checks: p50 === null ? 0 : 5,
});
const series: LatencySeries = {
  range: '24h',
  bucketMs: HOUR,
  start: 0,
  p50: 100,
  p95: 300,
  max: 300,
  points: [point(0, 80, 90), point(1, null, null), point(2, 100, 300)],
};

const chart = () =>
  render(
    <LatencyRangeChart series={series} incidents={[]} limit={200} now={3 * HOUR} range="24h" />,
  );

it('reads each measured period with the arrow keys, saying which passed the limit', () => {
  chart();
  const slider = screen.getByRole('slider');
  expect(slider.getAttribute('aria-valuemax')).toBe('2');
  fireEvent.focus(slider);
  expect(slider.getAttribute('aria-valuetext')).toMatch(/p50 100 ms · p95 300 ms.*acima/);
  expect(screen.getByRole('tooltip').textContent).toContain('p95 300 ms');
  fireEvent.keyDown(slider, { key: 'ArrowLeft' });
  // The empty period is skipped.
  expect(slider.getAttribute('aria-valuenow')).toBe('1');
  expect(slider.getAttribute('aria-valuetext')).toContain('p95 90 ms');
  expect(slider.getAttribute('aria-valuetext')).not.toContain('acima');
  fireEvent.keyDown(slider, { key: 'Escape' });
  expect(screen.queryByRole('tooltip')).toBeNull();
});
