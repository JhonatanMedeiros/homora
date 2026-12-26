// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { setLocale } from '@/i18n';
import { queryClient } from '@/lib/server-state';
import { NetworkHero } from './network-hero';
import { SignalRuler } from './signal-ruler';
import { signalColumn } from './signal-scale';
import { TopUsage } from './top-usage';

const at = Date.parse('2026-01-01T10:00:00.000Z');

function serve(answers: Record<string, unknown>) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string) => {
      const { pathname } = new URL(input, 'http://localhost');
      return pathname in answers
        ? Response.json(answers[pathname])
        : Response.json({ error: 'internal-error' }, { status: 500 });
    }),
  );
}
const show = (element: React.ReactElement) => render(<MemoryRouter>{element}</MemoryRouter>);

const reference = {
  id: 4,
  name: 'Synthetic reference',
  kind: 'public',
  state: 'ok',
  stale: false,
  latencyMs: 11,
  lastAttempt: at,
  uptimePct: null,
  measuredChecks: 48,
  unknownChecks: 0,
};

const wifi = (signals: readonly number[], current = true) => ({
  sources: [
    {
      connectionId: 1,
      name: 'Synthetic controller',
      provider: 'synthetic',
      collects: true,
      individual: true,
      records: 1,
      collection: {
        attemptedAt: at,
        failure: null,
        current,
        reading: {
          observedAt: at,
          gaps: [],
          connected: signals.length,
          wired: 0,
          wireless: signals.length,
          unattributed: 0,
          accessPoints: [
            {
              id: 'ap-garden',
              name: 'Garden',
              state: 'disconnected',
              clients: { '2.4': 0, '5': 0, '6': 0, unknown: 0 },
            },
          ],
        },
      },
      clients: signals.map((signalDbm, id) => ({
        id,
        accessPointId: 'ap-garden',
        hostname: `client-${id}`,
        address: null,
        mac: null,
        band: '5',
        signalDbm,
        signalPercent: null,
        device: null,
      })),
    },
  ],
});

const wan = {
  '/api/network-traffic/sources': {
    sources: [
      {
        connectionId: 2,
        name: 'Synthetic router',
        provider: 'openwrt',
        collects: true,
        recording: true,
        devices: [{ device: 'eth1', names: ['wan'], skipped: null }],
        attemptedAt: at,
        failure: null,
      },
    ],
  },
};
const history = (rxBytes: number, txBytes: number, to = at + 60_000) => ({
  period: '1h',
  from: at,
  to,
  stepMs: 60_000,
  rxBytes,
  txBytes,
  coveredMs: 60_000,
  points: [{ at, coveredMs: 60_000, rxBytes, txBytes }],
});

beforeEach(() => setLocale('en'));
afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

const stretch = async () =>
  (await screen.findByText('Download:', { exact: false })).closest('div')!;
const lines = (container: HTMLElement) => container.querySelectorAll('[style*="--w"]').length;

it('says what happens in one sentence, the path and the last day by the hour', async () => {
  serve({
    '/api/widget-sources/monitoring/connectivity': {
      generatedAt: at,
      items: [reference],
      total: 1,
    },
    '/api/inventory/network-wifi': wifi([-50]),
    '/api/services/uptime': {
      4: {
        range: '24h',
        uptimePct: 99,
        checks: 48,
        downChecks: 1,
        unknownChecks: 0,
        lastLatencyMs: 11,
        reconfigured: false,
        buckets: [
          { start: '2026-01-01T09:00:00.000Z', status: 'down' },
          ...Array.from({ length: 47 }, (_, index) => ({
            start: new Date(at + index * 1_800_000).toISOString(),
            status: 'up',
          })),
        ],
      },
    },
    ...wan,
    '/api/network-traffic': history(300_000_000, 60_000_000),
  });
  const { container } = show(<NetworkHero speed={null} />);
  expect(
    await screen.findByRole('heading', {
      name: 'The internet is answering. 1 access point is disconnected.',
    }),
  ).toBeTruthy();
  const down = await stretch();
  expect(down.textContent).toContain('40 Mbps');
  expect(lines(container)).toBe(2);
  expect(await screen.findByText('1 hour with failures')).toBeTruthy();
  expect(container.querySelectorAll('[data-status]')).toHaveLength(24);
});

it.each([
  ['a minute too old to be the traffic of now', history(300_000_000, 60_000_000, at + 600_000)],
  ['a measured zero', history(0, 0)],
])('draws no thickness for %s', async (_, answer) => {
  serve({ ...wan, '/api/network-traffic': answer });
  const { container } = show(<NetworkHero speed={null} />);
  await stretch();
  expect(lines(container)).toBe(0);
});

it('says there is no reading instead of drawing a zero', async () => {
  serve({ '/api/network-traffic/sources': { sources: [] } });
  const { container } = show(<NetworkHero speed={null} />);
  expect(await screen.findByText('No internet traffic reading')).toBeTruthy();
  expect(container.textContent).not.toContain('Mbps');
});

it('names the router only from where a person said the internet enters', async () => {
  const bare = { detail: null, serviceId: null, accessPoints: [], icon: '', deviceType: null };
  serve({
    '/api/network-traffic/sources': { sources: [] },
    '/api/inventory/topology': {
      view: 'physical',
      generatedAt: at,
      nodes: [
        {
          ...bare,
          id: 'asset:1',
          kind: 'equipment',
          name: 'Gateway box',
          uid: 'uid-gateway',
          linkType: null,
          status: null,
          conflicts: [],
          unregistered: 0,
        },
      ],
      links: [
        {
          id: 'l',
          from: 'asset:1',
          to: 'internet',
          kind: 'internet',
          origin: 'manual-link',
          confirmation: 'confirmed',
          source: null,
          since: at,
          reportedSince: null,
          seenAt: null,
          validUntil: null,
          stale: false,
          label: '',
          band: null,
          signalDbm: null,
          signalPercent: null,
          traffic: null,
          linkId: 1,
          conflicts: [],
        },
      ],
      ended: [],
      sources: [],
      ambiguousAddresses: 0,
    },
  });
  show(<NetworkHero speed={null} />);
  const link = await screen.findByRole('link', { name: 'Router' });
  const card = link.closest('h2')!.parentElement!;
  expect(within(card).getByText('Gateway box')).toBeTruthy();
  expect(within(card).getByText('Where the internet enters')).toBeTruthy();
});

it.each([
  [-95, 0],
  [-90, 0],
  [-70, 3],
  [-69, 4],
  [-60, 5],
  [-59, 6],
  [-30, 11],
  [-10, 11],
])('places %s dBm in column %s', (dbm, column) => {
  expect(signalColumn(dbm)).toBe(column);
});

it('counts the weak at -70 or worse and says how many a column leaves out', async () => {
  serve({ '/api/inventory/network-wifi': wifi([-70, -81, -52, -52, -52, -52, -52]) });
  show(<SignalRuler />);
  expect(await screen.findByText('2 at -70 dBm or worse')).toBeTruthy();
  expect(screen.getByText('+2')).toBeTruthy();
  expect(screen.getByRole('img', { name: 'client-0: -70 dBm, Weak' })).toBeTruthy();
});

it('places no client from an old reading', async () => {
  serve({ '/api/inventory/network-wifi': wifi([-50], false) });
  show(<SignalRuler />);
  expect(await screen.findByText('Out of date')).toBeTruthy();
  expect(screen.queryByRole('img')).toBeNull();
});

it('links the marks on a wide screen, and on a phone only the table', async () => {
  const body = wifi([-50]);
  const [client] = body.sources[0]!.clients;
  serve({
    '/api/inventory/network-wifi': {
      sources: [
        {
          ...body.sources[0],
          clients: [{ ...client, device: { uid: 'tv', name: 'TV', icon: '', deviceType: 'tv' } }],
        },
      ],
    },
  });
  const wide = window.innerWidth;
  window.innerWidth = 1280;
  const { unmount } = show(<SignalRuler />);
  expect(await screen.findByRole('link', { name: 'TV: -50 dBm, Good' })).toBeTruthy();
  unmount();

  window.innerWidth = 360;
  show(<SignalRuler />);
  expect(await screen.findByRole('img', { name: 'TV: -50 dBm, Good' })).toBeTruthy();
  expect(screen.queryByRole('link')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Signal of each client' }));
  expect(screen.getByRole('link', { name: 'TV' }).getAttribute('href')).toContain('tv');
  window.innerWidth = wide;
});

it.each([
  ['has not answered', () => new Promise<Response>(() => {}), 'Loading'],
  [
    'failed',
    async () => Response.json({ error: 'internal-error' }, { status: 500 }),
    'Internet traffic not read',
  ],
])('does not say there is no reading when the sources %s', async (_, answer, text) => {
  vi.stubGlobal('fetch', vi.fn(answer));
  show(<NetworkHero speed={null} />);
  expect((await screen.findAllByText(new RegExp(text))).length).toBeGreaterThan(0);
  expect(screen.queryByText('No internet traffic reading')).toBeNull();
});

const usage = (id: number, downloadBytes: number) => ({
  id,
  hostname: `client-${id}`,
  mac: null,
  device: null,
  downloadBytes,
  uploadBytes: 0,
});

it('fills each tile of the top users in proportion to the first, and a measured zero not at all', async () => {
  serve({
    '/api/inventory/network-consumers': {
      period: '24h',
      sources: [
        {
          connectionId: 1,
          name: 'Synthetic controller',
          provider: 'synthetic',
          collects: true,
          individual: true,
          records: 3,
          collection: null,
          state: 'measured',
          clients: 3,
          items: [usage(1, 8_000_000), usage(2, 2_000_000), usage(3, 0)],
        },
      ],
    },
  });
  show(<TopUsage />);
  const tiles = within(await screen.findByRole('list')).getAllByRole('listitem');
  expect(
    tiles.map((tile) => tile.querySelector<HTMLElement>('[data-share]')?.dataset.share ?? null),
  ).toEqual(['100', '25', null]);
  expect(tiles[2]!.textContent).toContain('0 B');
});
