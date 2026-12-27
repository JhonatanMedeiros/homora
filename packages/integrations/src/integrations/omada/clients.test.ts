import { describe, expect, it, vi } from 'vitest';
import { fixture } from '../../../test-support/integration-test-support.js';
import type { IntegrationTransport } from '../../backend.js';
import { createOmadaAdapter } from './backend.js';
import { createOmadaRegistration } from './registration.js';

// Synthetic values only: nothing here identifies a real Controller, site, device or client.
const config = {
  url: 'https://omada.example.test',
  omadacId: 'cccccccccccccccccccccccccccccccc',
  siteId: 'aaaaaaaaaaaaaaaaaaaaaaaa',
  tokenId: 'client-id-SYNTHETIC',
  secret: 'client-secret-SYNTHETIC',
};
type Response = { status: number; body?: unknown; retryAfterSeconds?: number } | Error;
type Route = 'sites' | 'clients' | 'devices' | 'collection';

const envelope = (result: unknown, errorCode = 0) => ({ errorCode, msg: 'Success.', result });
const ok = (body: unknown) => ({ status: 200, body });
const grid = (rows: unknown[], totalRows = rows.length, currentPage = 1, size = 100) =>
  ok(envelope({ totalRows, currentPage, currentSize: size, data: rows }));
const mac = (n: number) =>
  `00-00-5E-00-${String(Math.floor(n / 100)).padStart(2, '0')}-${String(n % 100).padStart(2, '0')}`;
const row = (n: number, more: Record<string, unknown> = {}) => ({
  mac: mac(n),
  active: true,
  wireless: false,
  ...more,
});
const access = (n: number, status: unknown = 1, name = `AP ${n}`) => ({
  mac: `00-00-5E-00-53-A${n}`,
  type: 'ap',
  status,
  name,
});
const base: Record<Route, Response> = {
  sites: ok(fixture('omada/sites.json')),
  clients: ok(fixture('omada/client-list.json')),
  devices: grid(
    [access(1, 1, 'Synthetic AP hall'), access(2, 3, 'Synthetic AP office'), access(3)],
    3,
    1,
    50,
  ),
  collection: ok(fixture('omada/history-enable.json')),
};
const kind = (path: string): Route =>
  path.includes('/devices')
    ? 'devices'
    : path.includes('/clients')
      ? 'clients'
      : path.includes('/history-enable')
        ? 'collection'
        : 'sites';
const pageOf = (path: string) =>
  Number(new URL(path, 'https://x.test').searchParams.get('page') ?? 1);

function setup(over: Partial<Record<Route, Response | ((path: string) => Response)>> = {}) {
  const calls: string[] = [];
  const transport = vi.fn<IntegrationTransport>(async (request) => {
    calls.push(request.path);
    const answer = over[kind(request.path)] ?? base[kind(request.path)];
    const chosen = typeof answer === 'function' ? answer(request.path) : answer;
    if (chosen instanceof Error) throw chosen;
    return {
      status: chosen.status,
      body: chosen.body ?? null,
      ...(chosen.retryAfterSeconds ? { retryAfterSeconds: chosen.retryAfterSeconds } : {}),
    };
  });
  const adapter = createOmadaAdapter(transport, (code) => new Error(code));
  return { collect: () => adapter.collectClients(config), calls, transport };
}
/** `total` wired clients served in pages of 100, optionally failing from one page on. */
const paged =
  (total: number, failFrom = Number.POSITIVE_INFINITY) =>
  (path: string): Response => {
    const current = pageOf(path);
    if (current >= failFrom) return { status: 500 };
    const rows = Array.from({ length: total }, (_, i) => row(i)).slice(
      (current - 1) * 100,
      current * 100,
    );
    return grid(rows, total, current);
  };
const clientCalls = (calls: string[]) => calls.filter((path) => kind(path) === 'clients');

describe('individual client collection', () => {
  it('normalizes wired and wireless clients with access point, band and signal', async () => {
    const { collect, calls } = setup();
    const reading = await collect();
    expect(reading.gaps).toEqual([]);
    expect(reading.clients).toEqual([
      {
        id: '00:00:5e:00:53:01',
        mac: '00:00:5e:00:53:01',
        hostname: 'Synthetic phone',
        address: '192.0.2.21',
        linkType: 'wifi',
        online: true,
        accessPoint: { id: '00:00:5e:00:53:a1', name: 'Synthetic AP hall' },
        band: '5',
        signalDbm: -58,
        signalPercent: 82,
      },
      expect.objectContaining({ hostname: 'sensor', band: '2.4', signalPercent: 0 }),
      expect.objectContaining({
        linkType: 'wired',
        accessPoint: null,
        band: null,
        signalDbm: null,
        signalPercent: null,
      }),
    ]);
    expect(reading.accessPoints).toEqual([
      { id: '00:00:5e:00:53:a1', name: 'Synthetic AP hall', status: 'connected' },
      { id: '00:00:5e:00:53:a2', name: 'Synthetic AP office', status: 'heartbeat-missed' },
      { id: '00:00:5e:00:53:a3', name: 'AP 3', status: 'connected' },
    ]);
    // The same restricted reads as the summary: GET paths only, and no per-client request.
    expect(clientCalls(calls)).toEqual([
      `/openapi/v1/${config.omadacId}/sites/${config.siteId}/clients?page=1&pageSize=100`,
    ]);
    expect(calls.every((path) => path.startsWith(`/openapi/v1/${config.omadacId}/`))).toBe(true);
  });

  it('leaves out what a version or an entry does not state', async () => {
    const { collect } = setup({
      clients: grid([
        { mac: mac(1), wireless: true, radioId: 9, rssi: 12, signalLevel: 101, ip: 'x'.repeat(60) },
        { mac: mac(2) },
        { mac: 'not-a-mac', active: true },
        null,
      ]),
    });
    const reading = await collect();
    expect(reading.gaps).toEqual(expect.arrayContaining(['unreadable-items', 'presence-unknown']));
    expect(reading.clients).toEqual([
      expect.objectContaining({
        linkType: 'wifi',
        online: false,
        accessPoint: null,
        band: null,
        signalDbm: null,
        signalPercent: null,
        address: null,
        hostname: null,
      }),
      expect.objectContaining({ linkType: 'unknown', online: false }),
    ]);
  });

  it('reads every page, and says when the list is longer than it reads', async () => {
    const two = setup({ clients: paged(150) });
    await expect(two.collect()).resolves.toMatchObject({ gaps: [] });
    expect(clientCalls(two.calls)).toHaveLength(2);

    const long = setup({ clients: paged(1234) });
    const reading = await long.collect();
    expect(clientCalls(long.calls)).toHaveLength(10);
    expect(reading.clients).toHaveLength(1000);
    expect(reading.gaps).toEqual(['truncated']);
  });

  it('keeps what was read when a later page fails or the list moves', async () => {
    const failed = await setup({ clients: paged(250, 2) }).collect();
    expect(failed.clients).toHaveLength(100);
    expect(failed.gaps).toEqual(['page-failed']);

    const moving = await setup({
      clients: (path) => {
        const current = pageOf(path);
        const rows = Array.from({ length: current === 1 ? 100 : 20 }, (_, i) =>
          row(i + (current - 1) * 90),
        );
        return grid(rows, current === 1 ? 130 : 120, current);
      },
    }).collect();
    expect(moving.gaps).toEqual(['list-changed']);
    // A client on both pages is listed once.
    expect(new Set(moving.clients.map((client) => client.id)).size).toBe(moving.clients.length);
  });

  it.each([
    [
      'a later page repeats the first',
      (path: string) =>
        grid(
          Array.from({ length: 100 }, (_, i) => row(i)),
          200,
          pageOf(path),
        ),
    ],
    [
      'there are more rows than announced',
      () =>
        grid(
          Array.from({ length: 100 }, (_, i) => row(i)),
          0,
        ),
    ],
    ['one page lists a client twice', () => grid([row(1), row(1)])],
  ])('does not count the list as whole when %s', async (_name, clients) => {
    const reading = await setup({ clients }).collect();
    expect(reading.gaps).toEqual(['list-changed']);
  });

  it('does not take the answer to another page as the one it asked for', async () => {
    const first = (i: number) => Array.from({ length: 100 }, (_, n) => row(n + i));
    const later = await setup({
      clients: (path) => grid(first((pageOf(path) - 1) * 100), 200, 1),
    }).collect();
    expect(later.clients).toHaveLength(100);
    expect(later.gaps).toEqual(['page-failed']);

    await expect(setup({ clients: grid([row(1)], 1, 2) }).collect()).rejects.toMatchObject({
      networkFailure: 'unavailable',
    });
  });

  it('reports a missing device list as incomplete coverage, not as no access points', async () => {
    const reading = await setup({ devices: { status: 500 } }).collect();
    expect(reading.accessPoints).toBeNull();
    expect(reading.gaps).toEqual(['access-points-unavailable']);
    expect(reading.clients).toHaveLength(3);
  });

  it.each([
    [false, false, 'collection-disabled'],
    [true, false, 'collection-unknown'],
  ])('does not call an empty list zero with history %s/%s', async (stat, data, gap) => {
    const reading = await setup({
      clients: grid([]),
      collection: ok(envelope({ clientStatEnable: stat, clientsDataEnable: data })),
    }).collect();
    expect(reading.gaps).toEqual([gap]);
  });

  // `trafficDown`/`trafficUp` in bytes and `uptime` in seconds, as published from 6.2.0.
  it('reads the byte counters where the version publishes them, and nothing where it does not', async () => {
    const { collect, calls } = setup({
      clients: grid([
        row(1, { trafficDown: 9000, trafficUp: 0, uptime: 120 }),
        row(2, { trafficDown: 9000 }),
        row(3, { trafficDown: -1, trafficUp: 10, uptime: 5 }),
        row(4, { trafficDown: 1, trafficUp: 2, uptime: 'long' }),
      ]),
    });
    const { clients } = await collect();
    expect(clients.map((client) => client.traffic)).toEqual([
      { downloadBytes: 9000, uploadBytes: 0, connectedSeconds: 120 },
      undefined,
      undefined,
      { downloadBytes: 1, uploadBytes: 2, connectedSeconds: null },
    ]);
    // Counters come in the list that was already read: no request per client.
    expect(clientCalls(calls)).toHaveLength(1);
  });

  it('keeps a measured zero, and asks about history only for an empty list', async () => {
    const empty = setup({ clients: grid([]) });
    await expect(empty.collect()).resolves.toMatchObject({ clients: [], gaps: [] });
    expect(empty.calls.some((path) => kind(path) === 'collection')).toBe(true);
    const full = setup();
    await full.collect();
    expect(full.calls.some((path) => kind(path) === 'collection')).toBe(false);
  });

  it.each([
    ['an error code', ok(envelope({}, -1)), 'refused'],
    ['403', { status: 403 }, 'refused'],
    ['401', { status: 401 }, 'auth'],
    ['429', { status: 429, retryAfterSeconds: 90 }, 'rate-limited'],
    ['a broken body', ok(envelope({ totalRows: 'many' })), 'unavailable'],
    ['a TLS error', Object.assign(new Error('tls'), { code: 'CERT_HAS_EXPIRED' }), 'certificate'],
  ])('fails the whole reading on %s without the source text', async (_name, answer, failure) => {
    const { collect } = setup({ clients: answer });
    await expect(collect()).rejects.toMatchObject({
      networkFailure: failure,
      message: expect.stringMatching(/Omada/u) as string,
    });
  });

  it('reads only the configured site of a credential that sees several', async () => {
    const other = 'b'.repeat(24);
    const sites = grid([{ siteId: other }, { siteId: config.siteId }], 2, 1, 50);
    const { collect, calls } = setup({ sites });
    await collect();
    expect(calls.some((path) => path.includes(other))).toBe(false);
    await expect(
      setup({ sites: grid([{ siteId: other }], 1, 1, 50) }).collect(),
    ).rejects.toMatchObject({ networkFailure: 'site' });
  });

  it('is offered by the registration through the host transport', async () => {
    const registration = createOmadaRegistration((code) => new Error(code));
    const { transport } = setup();
    const read = registration.prepareNetworkClients!({
      publicConfig: config,
      credentials: { tokenId: config.tokenId, secret: config.secret },
      transport,
    });
    await expect(read()).resolves.toMatchObject({ gaps: [] });
  });
});
