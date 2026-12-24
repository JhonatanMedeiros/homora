// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { SpeedtestHistory } from '@homora/contracts';
import { setLocale } from '@/i18n';
import { queryClient } from '@/lib/server-state';
import { NetworkSources } from './network-sources';
import { SpeedtestHistorySection } from './speedtest-history';

const result = (
  id: number,
  more: Partial<SpeedtestHistory['results'][number]> = {},
): SpeedtestHistory['results'][number] => ({
  id,
  status: 'completed',
  at: Date.parse('2026-01-01T10:00:00.000Z') + id * 3_600_000,
  downloadBps: 100_000_000,
  uploadBps: 20_000_000,
  pingMs: 0,
  jitterMs: null,
  ...more,
});

const connection = {
  id: 2,
  type: 'speedtest-tracker',
  name: 'Synthetic speed',
  url: 'https://speedtest.example.test',
  allowPrivate: false,
  hasSecret: true,
  hasCa: false,
};

function serve({
  history,
  connections = [connection],
  data,
}: {
  history?: SpeedtestHistory;
  connections?: (typeof connection)[];
  data?: unknown;
}) {
  const sent: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string) => {
      const { pathname, search } = new URL(input, 'http://localhost');
      sent.push(pathname + search);
      if (pathname === '/api/connections') return Response.json(connections);
      if (pathname === '/api/integrations/catalog')
        return Response.json([
          { type: 'speedtest-tracker', label: 'Speedtest', capabilities: ['speedtest-results'] },
        ]);
      if (pathname === '/api/connections/2/speedtests' && history) return Response.json(history);
      if (pathname === '/api/connections/2/data' && data)
        return Response.json({ data, checkedAt: '2026-01-01T12:00:00.000Z' });
      return Response.json({ error: 'internal-error' }, { status: 500 });
    }),
  );
  return sent;
}

const show = (view = <SpeedtestHistorySection />) => render(<MemoryRouter>{view}</MemoryRouter>);

/** What a result row says after its time. */
const cells = (row: HTMLElement) =>
  within(row)
    .getAllByRole('cell')
    .slice(1)
    .map((cell) => cell.textContent);

beforeEach(() => {
  setLocale('en');
});
afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

it('lists the tests with speed and latency drawn apart, and pages through them', async () => {
  const sent = serve({
    history: {
      results: [result(2, { status: 'failed' }), result(1)],
      page: 1,
      lastPage: 2,
      total: 30,
    },
  });
  show();
  expect(await screen.findByRole('img', { name: /speed of the tests/ })).toBeTruthy();
  expect(screen.getByRole('img', { name: /Latency of the tests/ })).toBeTruthy();
  const [, failed, completed] = within(screen.getByRole('table')).getAllByRole('row');
  // A failed test measured nothing; a ping of zero is a measurement.
  expect(cells(failed!)).toEqual([
    'Failed',
    'Not reported',
    'Not reported',
    'Not reported',
    'Not reported',
  ]);
  expect(cells(completed!)).toEqual(['Completed', '100 Mbps', '20 Mbps', '0 ms', 'Not reported']);
  expect(sent).toContain('/api/connections/2/speedtests?page=1&days=30');
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await waitFor(() => expect(sent).toContain('/api/connections/2/speedtests?page=2&days=30'));
  fireEvent.click(screen.getByRole('radio', { name: 'All' }));
  await waitFor(() => expect(sent).toContain('/api/connections/2/speedtests?page=1'));
});

it('says when the period has no test or the history cannot be read', async () => {
  serve({ history: { results: [], page: 1, lastPage: 1, total: 0 } });
  show();
  expect(await screen.findByText('No test in this period.')).toBeTruthy();
  cleanup();
  queryClient.clear();
  serve({});
  show();
  expect(await screen.findByText(/history could not be read/)).toBeTruthy();
});

it('goes back when the page asked for no longer exists', async () => {
  serve({ history: { results: [result(1)], page: 1, lastPage: 2, total: 26 } });
  show();
  const next = await screen.findByRole('button', { name: 'Next' });
  // By now the second page is older than the period.
  const asked: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string) => {
      const { search } = new URL(input, 'http://localhost');
      asked.push(search);
      return Response.json(
        search.includes('page=2')
          ? { results: [], page: 2, lastPage: 1, total: 25 }
          : { results: [result(1)], page: 1, lastPage: 1, total: 1 },
      );
    }),
  );
  fireEvent.click(next);
  await waitFor(() => expect(asked).toContain('?page=2&days=30'));
  await waitFor(() => expect(screen.queryByText('No test in this period.')).toBeNull());
  expect(await screen.findByRole('table')).toBeTruthy();
});

it('draws nothing without a speed-test connection', async () => {
  const sent = serve({ connections: [] });
  const { container } = show();
  await waitFor(() => expect(sent).toHaveLength(2));
  expect(container.textContent).toBe('');
});

it('reads a test time without a zone as UTC', async () => {
  serve({
    data: { download: '1 Mbps', upload: '1 Mbps', ping: 1, testedAt: '2026-01-01 10:00:00' },
  });
  show(<NetworkSources kind="speed" />);
  const zoned = new Intl.DateTimeFormat('en', { timeStyle: 'short' }).format(
    Date.parse('2026-01-01T10:00:00Z'),
  );
  expect((await screen.findByText(/Test run/)).textContent!.replaceAll(/\s/gu, ' ')).toContain(
    zoned.replaceAll(/\s/gu, ' '),
  );
});
