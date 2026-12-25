// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { SpeedtestHistory } from '@homora/contracts';
import { setLocale } from '@/i18n';
import { queryClient } from '@/lib/server-state';
import { NetworkSources } from './network-sources';
import { SpeedStat } from './speed-stat';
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

const table = () => screen.getByRole('table', { name: 'Tests of Synthetic speed' });
const total = (label: string) => {
  const value = screen.getByText(label, { selector: 'p' }).nextElementSibling!;
  return [value.textContent, value.nextElementSibling!.textContent];
};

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
  const [, failed, completed] = within(table()).getAllByRole('row');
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
  // The pager comes with the whole list, not with the few recent tests.
  expect(screen.queryByRole('button', { name: 'Next' })).toBeNull();
  fireEvent.click(screen.getByRole('radio', { name: 'All' }));
  await waitFor(() => expect(sent).toContain('/api/connections/2/speedtests?page=1'));
});

/** A period of `count` tests, newest first, as the service pages them. */
function servePeriod(count: number) {
  const all = Array.from({ length: count }, (_, index) =>
    result(count - index, { downloadBps: (count - index) * 1_000_000, pingMs: 10 }),
  );
  const lastPage = Math.ceil(count / 25);
  const sent: string[] = [];
  serve({});
  const base = globalThis.fetch;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string) => {
      const { pathname, searchParams, search } = new URL(input, 'http://localhost');
      if (pathname !== '/api/connections/2/speedtests') return base(input);
      sent.push(search);
      const page = Number(searchParams.get('page'));
      return Response.json({
        results: all.slice((page - 1) * 25, page * 25),
        page,
        lastPage,
        total: count,
      });
    }),
  );
  return sent;
}

it('takes the median over every page of the period, and lists the newest five', async () => {
  const sent = servePeriod(40);
  show();
  // 1 to 40 Mbps: the middle of the period is 20.5, not the 28 of the first page.
  await waitFor(() =>
    expect(total('Download')).toEqual(['40 Mbps', 'period median 20.5 Mbps (40 tests)']),
  );
  expect(total('Ping')).toEqual(['10 ms', 'period median 10 ms (40 tests)']);
  expect(sent).toContain('?page=2&days=30');
  expect(within(table()).getAllByRole('row')).toHaveLength(6);
  fireEvent.click(screen.getByRole('button', { name: 'Show all 25' }));
  expect(within(table()).getAllByRole('row')).toHaveLength(26);
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await waitFor(() => expect(within(table()).getAllByRole('row')).toHaveLength(16));
});

it('claims no median for a period too long to read whole', async () => {
  const sent = servePeriod(225);
  show();
  await waitFor(() => expect(total('Download')).toEqual(['225 Mbps', 'no median over 200 tests']));
  expect(
    screen.getByText('The charts show the tests of this page, of 225 in the period.'),
  ).toBeTruthy();
  // The first page and the last one a median could read, and nothing between.
  expect(sent.every((search) => /page=(1|8)&/.test(search))).toBe(true);
});

it('reads a short period whole when the first page still counts the whole history', async () => {
  // The service ignored the date filter: only a page that reaches past the period says where it ends.
  const all = Array.from({ length: 40 }, (_, index) =>
    result(40 - index, { downloadBps: (40 - index) * 1_000_000 }),
  );
  serve({});
  const base = globalThis.fetch;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string) => {
      const { pathname, searchParams } = new URL(input, 'http://localhost');
      if (pathname !== '/api/connections/2/speedtests') return base(input);
      const page = Number(searchParams.get('page'));
      return Response.json({
        results: all.slice((page - 1) * 25, page * 25),
        page,
        lastPage: page === 1 ? 90 : page === 2 ? 2 : page - 1,
        total: page === 1 ? 2231 : 40,
      });
    }),
  );
  show();
  await waitFor(() =>
    expect(total('Download')).toEqual(['40 Mbps', 'period median 20.5 Mbps (40 tests)']),
  );
  // The list counts the period it read, not the history the first page announced.
  fireEvent.click(screen.getByRole('button', { name: 'Show all 25' }));
  expect(screen.getByText('Page 1 of 2')).toBeTruthy();
});

it('shows the speeds of the last finished test and the state of the newest one', async () => {
  serve({
    history: {
      results: [result(3, { status: 'failed' }), result(2), result(1, { downloadBps: null })],
      page: 1,
      lastPage: 1,
      total: 3,
    },
  });
  show();
  await screen.findByRole('table');
  const [download, detail] = total('Download');
  expect(download).toBe('100 Mbps');
  expect(detail).toMatch(/^test of .+ · period median 100 Mbps \(1 test\)$/);
  expect(total('Last test')[1]).toMatch(/Failed$/);
});

it('gives no speed when no test of the period finished', async () => {
  serve({
    history: { results: [result(1, { status: 'failed' })], page: 1, lastPage: 1, total: 1 },
  });
  show();
  await screen.findByRole('table');
  expect(total('Upload')).toEqual(['—', 'No completed test in the period.']);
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
  const six = [6, 5, 4, 3, 2, 1].map((id) => result(id));
  // Too long to read whole, so the second page is only asked for when turned to.
  serve({ history: { results: six, page: 1, lastPage: 9, total: 210 } });
  show();
  await screen.findByRole('table');
  fireEvent.click(screen.getByRole('button', { name: 'Show all 6' }));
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

it('says how to add a speed-test connection when there is none', async () => {
  const sent = serve({ connections: [] });
  show();
  expect(await screen.findByText('No Speedtest Tracker connection.')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Manage integrations' })).toBeTruthy();
  expect(sent.some((path) => path.includes('speedtests'))).toBe(false);
});

it.each([
  ['the connections', ''],
  ['the latest test', '/data'],
])('loads the speed figure behind a skeleton while %s are read', async (_, held) => {
  serve({});
  const base = globalThis.fetch;
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string) =>
      input.endsWith(held) ? new Promise<Response>(() => {}) : base(input),
    ),
  );
  show(<SpeedStat />);
  await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Loading...'));
  expect(screen.queryByText('—')).toBeNull();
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
