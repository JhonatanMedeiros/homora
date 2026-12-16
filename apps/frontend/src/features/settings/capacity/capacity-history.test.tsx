// @vitest-environment happy-dom
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { setLocale } from '@/i18n/index';
import { CapacityHistory } from './capacity-history';

function historyFetch(hour: number) {
  return (url: string) => {
    if (url.includes('/history'))
      return Promise.resolve(
        new Response(
          JSON.stringify({
            resolution: 'hour',
            points: [],
            truncated: false,
            buckets: [
              {
                at: hour - 7_200_000,
                count: 12,
                expected: 12,
                min: 0.4,
                max: 0.6,
                usedSum: 600,
                totalSum: 1200,
              },
              {
                at: hour - 3_600_000,
                count: 6,
                expected: 12,
                min: 0.5,
                max: 0.7,
                usedSum: 360,
                totalSum: 600,
              },
            ],
          }),
        ),
      );
    return Promise.resolve(new Response('{}', { status: 404 }));
  };
}

it('shows partial coverage as a gap and offers a table instead of reporting a zero', async () => {
  setLocale('en');
  const now = Date.now();
  const hour = Math.floor(now / 3_600_000) * 3_600_000;
  vi.stubGlobal('fetch', vi.fn(historyFetch(hour)));
  render(
    <CapacityHistory
      item={{
        id: 'a1cf05d3-4fb7-4e0c-9d97-884dbd663b41',
        sourceKind: 'agent',
        sourceId: 'agent',
        resourceKey: 'host',
        resourceName: 'Memory',
        metric: 'memory',
        unit: 'bytes',
        intervalMs: 300_000,
        freshness: 'fresh',
        lastAttemptAt: null,
        severity: null,
        last: null,
        policy: null,
        ruleEnabled: false,
        maintenanceServiceId: null,
        maintenanceStatus: 'unconfigured',
      }}
    />,
  );
  expect(await screen.findByRole('img', { name: /Gaps indicate missing data/u })).toBeTruthy();
  expect(screen.getByText(/Some observations are missing/u)).toBeTruthy();
  fireEvent.click(screen.getByText('View readings as a table'));
  expect(screen.getByText('6/12')).toBeTruthy();
  expect(screen.getByText('60%')).toBeTruthy();
});
