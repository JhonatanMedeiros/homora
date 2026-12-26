// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { setLocale } from '@/i18n';
import { setDatePreference } from '@/lib/date-preferences';
import { queryClient } from '@/lib/server-state';
import { HourStrip } from './hour-strip';

afterEach(() => {
  cleanup();
  queryClient.clear();
  setDatePreference('timeZone', '');
  setDatePreference('hourFormat', 'auto');
  vi.unstubAllGlobals();
});

const HOUR = 3_600_000;

/** A day of half hours ending at `to`, which says nothing went wrong. */
const uptime = (to: number) => ({
  7: {
    range: '24h',
    uptimePct: 100,
    checks: 48,
    downChecks: 0,
    unknownChecks: 0,
    lastLatencyMs: 10,
    reconfigured: false,
    buckets: Array.from({ length: 48 }, (_, index) => ({
      start: new Date(to - 24 * HOUR + index * (HOUR / 2)).toISOString(),
      status: 'up',
    })),
  },
});

const reference = {
  id: 7,
  name: 'Public reference',
  kind: 'public',
  state: 'ok',
  stale: false,
  lastAttempt: null,
  latencyMs: 10,
  uptimePct: 100,
  measuredChecks: 48,
  unknownChecks: 0,
};

it.each([
  // The hour from 1 to 2 happens twice.
  ['2026-11-01T07:30:00Z', ['1:30 GMT-4', '1:30 GMT-5']],
  // 24 real hours back from 10:30 reach 9:30 of the day before, which the day has again.
  ['2026-03-08T14:30:00Z', ['09:30 GMT-5', '09:30 GMT-4']],
])(
  'tells apart two hours that read alike on the day the clocks change, at %s',
  async (iso, two) => {
    setLocale('en');
    setDatePreference('timeZone', 'America/New_York');
    setDatePreference('hourFormat', '24h');
    const to = Date.parse(iso);
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) =>
        Response.json(
          String(input).startsWith('/api/services/uptime')
            ? uptime(to)
            : { generatedAt: to, items: [reference], total: 1 },
        ),
      ),
    );
    render(<HourStrip />);
    const labels = (await screen.findAllByRole('listitem')).map((item) => item.textContent);
    expect(labels).toHaveLength(24);
    expect(new Set(labels).size).toBe(24);
    for (const time of two)
      expect(labels.filter((label) => label?.includes(time.padStart(11, '0')))).toHaveLength(1);
  },
);
