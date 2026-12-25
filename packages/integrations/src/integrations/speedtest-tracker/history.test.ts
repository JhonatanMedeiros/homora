import { describe, expect, it, vi } from 'vitest';
import { fixture } from '../../../test-support/integration-test-support.js';
import type { IntegrationTransport } from '../../backend.js';
import { createSpeedtestTrackerRegistration } from './registration.js';

// Synthetic values only: nothing here identifies a real instance, provider or address.
const token = '1|speedtest-SECRET321';
const list = fixture('speedtest-tracker/results-list.json') as {
  data: Record<string, unknown>[];
  meta: Record<string, unknown>;
};

const listed: { status: number; body?: unknown } = { status: 200, body: list };

function setup(answer: typeof listed | Error = listed, url = 'https://speedtest.example.test') {
  const transport = vi.fn<IntegrationTransport>(async () => {
    if (answer instanceof Error) throw answer;
    return { status: answer.status, body: answer.body ?? null };
  });
  const read = createSpeedtestTrackerRegistration((code) => new Error(code))
    .prepareSpeedtestHistory!({
    publicConfig: { url },
    credentials: { secret: token },
    transport,
  });
  return { read, transport };
}
const requested = (transport: ReturnType<typeof setup>['transport']) => {
  const [request] = transport.mock.calls[0]!;
  return { ...request, url: new URL(request.path, request.origin) };
};

describe('speed test history', () => {
  it('keeps the numbers, the status and the time, and nothing that identifies the line', async () => {
    const page = await setup().read({ page: 1, since: null });
    expect(page).toEqual({
      page: 1,
      lastPage: 3,
      total: 53,
      results: [
        {
          id: 3,
          status: 'completed',
          at: Date.UTC(2026, 2, 10, 9, 0, 42),
          downloadBps: 98_765_424,
          uploadBps: 18_765_424,
          pingMs: 12.345,
          jitterMs: 1.25,
        },
        {
          id: 2,
          status: 'failed',
          at: Date.UTC(2026, 2, 9, 9),
          downloadBps: null,
          uploadBps: null,
          pingMs: null,
          jitterMs: null,
        },
        {
          id: 1,
          status: 'completed',
          at: Date.UTC(2026, 2, 8, 9),
          downloadBps: 0,
          uploadBps: 0,
          pingMs: 0,
          jitterMs: null,
        },
      ],
    });
    expect(JSON.stringify(page)).not.toMatch(/Example|203\.0|198\.51|192\.0|00:00:5e|https:/i);
  });

  it('reads a recorded page: every state, with a measurement only where the test made one', async () => {
    const page = await setup({
      status: 200,
      body: fixture('speedtest-tracker/results-recorded.json'),
    }).read({ page: 1, since: null });
    expect(page).toMatchObject({ lastPage: 1, total: 8 });
    expect(page.results.map(({ status, downloadBps }) => [status, downloadBps])).toEqual([
      ['running', null],
      ['failed', null],
      ['completed', 104_000_000],
      ['skipped', null],
      ['completed', 100_000_000],
      ['completed', 92_000_000],
      ['completed', 96_000_000],
      ['completed', 88_000_000],
    ]);
    // A completed test says its zone; a failed one has only `created_at`, which is read as UTC.
    expect(page.results[2]!.at).toBe(Date.parse('2026-12-24T13:52:58Z'));
    expect(page.results[1]!.at).toBe(Date.parse('2026-12-25T08:52:58Z'));
  });

  it('asks for one page, newest first, under the path the application is published on', async () => {
    const { read, transport } = setup(undefined, 'https://home.example.test/speed/');
    await read({ page: 2, since: Date.UTC(2026, 2, 3, 15, 30) });
    const { url, authorization, accept, origin } = requested(transport);
    expect(origin).toBe('https://home.example.test');
    expect(url.pathname).toBe('/speed/api/v1/results');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      'page[size]': '25',
      'page[number]': '2',
      sort: '-created_at',
      // Twelve hours earlier than the period: the service may keep its times that far behind UTC.
      'filter[start_at]': '2026-03-03 03:30:00',
    });
    expect(authorization).toBe(`Bearer ${token}`);
    expect(accept).toBe('application/json');
    expect(url.href).not.toContain('SECRET');
  });

  it('reads a time without a zone as UTC whatever the zone of the server', async () => {
    const zone = process.env.TZ;
    try {
      for (const tz of ['UTC', 'America/New_York', 'Asia/Kathmandu']) {
        process.env.TZ = tz;
        const page = await setup().read({ page: 1, since: null });
        expect(page.results[1]!.at).toBe(Date.UTC(2026, 2, 9, 9));
      }
    } finally {
      if (zone === undefined) delete process.env.TZ;
      else process.env.TZ = zone;
    }
  });

  it('lists a repeated test once and leaves out what it cannot read', async () => {
    const [first] = list.data;
    const page = await setup({
      status: 200,
      body: {
        ...list,
        data: [
          first,
          first,
          { id: 'x' },
          null,
          { id: 9, status: 'surprise', created_at: 'yesterday', ping: '3', download: -5 },
        ],
      },
    }).read({ page: 1, since: null });
    expect(page.results).toHaveLength(2);
    expect(page.results[1]).toEqual({
      id: 9,
      status: 'unknown',
      at: null,
      downloadBps: null,
      uploadBps: null,
      pingMs: null,
      jitterMs: null,
    });
  });

  it('never offers more pages than its limit, whatever the service claims', async () => {
    const huge = Number.MAX_SAFE_INTEGER;
    const page = await setup({
      status: 200,
      body: { ...list, meta: { ...list.meta, last_page: huge, total: huge } },
    }).read({ page: 1, since: null });
    expect(page).toMatchObject({ lastPage: 400, total: 10_000 });
  });

  it('keeps only the tests of the period, and stops paging at the first older one', async () => {
    // The service ignored the filter it was sent: newest first, so what follows is older still.
    const page = await setup({
      status: 200,
      body: { ...list, meta: { ...list.meta, last_page: 90, total: 2231 } },
    }).read({ page: 3, since: Date.UTC(2026, 2, 9) });
    expect(page.results.map((result) => result.id)).toEqual([3, 2]);
    expect(page).toMatchObject({ page: 3, lastPage: 3, total: 52 });
  });

  it('ends on the page before when a whole page is older than the period', async () => {
    const page = await setup().read({ page: 2, since: Date.UTC(2026, 3, 1) });
    expect(page).toEqual({ results: [], page: 2, lastPage: 1, total: 25 });
  });

  it.each([
    ['401', { status: 401 }, 'auth'],
    ['403', { status: 403 }, 'auth'],
    ['429', { status: 429 }, 'rate-limited'],
    ['500', { status: 500 }, 'unavailable'],
    ['no paginator', { status: 200, body: { data: [] } }, 'unavailable'],
    [
      'too many rows',
      { status: 200, body: { ...list, data: Array.from({ length: 26 }, () => ({})) } },
      'unavailable',
    ],
    ['a transport error', new Error(`connect failed ${token}`), 'unavailable'],
  ])('fails on %s with a fixed message', async (_label, answer, failure) => {
    await expect(setup(answer).read({ page: 1, since: null })).rejects.toMatchObject({
      networkFailure: failure,
      message: 'Could not read the Speedtest Tracker history.',
    });
  });

  it('refuses a stored configuration the summary would refuse, before any request', () => {
    expect(() => setup(undefined, 'http://speedtest.example.test')).toThrow('https-url-required');
  });
});
