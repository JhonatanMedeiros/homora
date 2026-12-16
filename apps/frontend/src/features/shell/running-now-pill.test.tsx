// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { setLocale } from '@/i18n';
import { queryClient } from '@/lib/server-state';
import { RunningNowPill } from './running-now-pill';

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

it('shows active maintenance windows and running heartbeats and navigates on click', async () => {
  setLocale('en');
  const now = Date.now();
  vi.stubGlobal(
    'fetch',
    vi.fn<(url: string) => Promise<unknown>>((url) => {
      if (url.includes('/api/maintenance')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              windows: [
                {
                  id: 1,
                  serviceId: 5,
                  startsAt: now - 60_000,
                  endsAt: now + 30 * 60_000,
                  note: 'Kernel upgrade',
                },
              ],
            }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve([
            {
              id: 2,
              name: 'Database dump',
              serviceId: null,
              schedule: { kind: 'interval', intervalMs: 3_600_000, anchor: 0 },
              isPublic: false,
              requiresToken: false,
              toleranceMs: 60_000,
              maxRuntimeMs: 600_000,
              enabled: true,
              nextAt: now + 3_600_000,
              nextDeadline: now + 3_660_000,
              status: 'healthy',
              conditions: [],
              conditionsTruncated: false,
              runs: [{ id: 'dump-1', startedAt: now - 30_000, deadline: now + 300_000 }],
              runsTruncated: false,
              manuallyResolved: false,
              occurrences: { reported: 1, missed: 0, pending: 0 },
            },
          ]),
      });
    }),
  );

  const onNavigate = vi.fn<(id: string) => void>();
  render(<RunningNowPill onNavigate={onNavigate} />);

  const trigger = await screen.findByRole('button', { name: '2 active tasks' });
  fireEvent.click(trigger);

  expect(await screen.findByText('Kernel upgrade')).toBeTruthy();
  expect(screen.getByText('Heartbeat run · Database dump')).toBeTruthy();
  fireEvent.click(screen.getByText('Kernel upgrade'));
  expect(onNavigate).toHaveBeenCalledWith('maintenance');
});
