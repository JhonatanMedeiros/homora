// @vitest-environment happy-dom
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { NetworkReading, WifiSource } from '@homora/contracts';
import { setLocale } from '@/i18n';
import { queryClient } from '@/lib/server-state';
import { AccessPoints } from './access-points';
import { AttentionLine, DevicesStat } from './device-stats';

const readAt = Date.parse('2026-01-01T10:00:00.000Z');
const counts = { '2.4': 0, '5': 0, '6': 0, unknown: 0 };

const reading = (more: Partial<NetworkReading> = {}): NetworkReading => ({
  observedAt: readAt,
  gaps: [],
  connected: 1,
  wired: 0,
  wireless: 1,
  unattributed: 0,
  accessPoints: [
    { id: 'ap-hall', name: 'Hall', state: 'connected', clients: { ...counts, '5': 1 } },
  ],
  ...more,
});

const source = (
  value: NetworkReading | null,
  signalDbm = -58,
  more: Partial<WifiSource> = {},
): WifiSource => ({
  connectionId: 1,
  name: 'Synthetic controller',
  provider: 'synthetic',
  collects: true,
  individual: true,
  records: 1,
  collection: { attemptedAt: readAt, failure: null, current: true, reading: value },
  clients: [
    {
      id: 1,
      accessPointId: 'ap-hall',
      hostname: 'synthetic-phone',
      address: null,
      mac: null,
      band: '5',
      signalDbm,
      signalPercent: null,
      device: null,
    },
  ],
  ...more,
});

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
const accessPoints = (...sources: WifiSource[]) => {
  serve({ '/api/inventory/network-wifi': { sources } });
  render(
    <MemoryRouter>
      <AccessPoints />
    </MemoryRouter>,
  );
};
const row = async (name: string) => (await screen.findByText(name)).closest('li')!;

beforeEach(() => setLocale('en'));
afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

it.each([
  [-58, 'No weak signal among the clients listed'],
  [-80, '≥ 1 with weak signal'],
])('shows a shortened list as a floor, weak signals included (%s dBm)', async (dbm, signal) => {
  accessPoints(source(reading({ gaps: ['truncated'] }), dbm));
  const hall = within(await row('Hall'));
  expect(hall.getByText('≥ 1 client')).toBeTruthy();
  expect(hall.getByText(signal)).toBeTruthy();
});

it('shows a dash and no healthy mark when collection is off at the source', async () => {
  accessPoints(
    source(
      reading({
        gaps: ['collection-disabled'],
        wireless: 0,
        accessPoints: [{ id: 'ap-x', name: 'Attic', state: 'connected', clients: counts }],
      }),
      -58,
      { clients: [] },
    ),
  );
  const attic = await row('Attic');
  expect(within(attic).getByText('— clients')).toBeTruthy();
  expect(within(attic).queryByText('0 clients')).toBeNull();
  expect(attic.querySelector('.bg-success')).toBeNull();
});

const UNREAD = 'No client reading. Not connected does not mean zero.';
const attic = (state: 'connected' | 'disconnected', current = true) =>
  source(null, -58, {
    collection: {
      attemptedAt: readAt,
      failure: null,
      current,
      reading: reading({
        wireless: 0,
        accessPoints: [{ id: 'ap-x', name: 'Attic', state, clients: counts }],
      }),
    },
    clients: [],
  });

it.each([
  ['disconnected', attic('disconnected'), true],
  ['disconnected, last read long ago', attic('disconnected', false), true],
  ['connected, last read long ago', attic('connected', false), false],
])('never counts zero clients on a point with no reading (%s)', async (_case, held, noted) => {
  accessPoints(held);
  const found = within(await row('Attic'));
  expect(found.getByText('— clients')).toBeTruthy();
  expect(found.queryByText('0 clients')).toBeNull();
  // The Wi-Fi tab's own words, for a point that is off the network.
  expect(found.queryByText(UNREAD) !== null).toBe(noted);
});

it('keeps a measured zero', async () => {
  accessPoints(attic('connected'));
  const found = within(await row('Attic'));
  expect(found.getByText('0 clients')).toBeTruthy();
  expect(found.queryByText(UNREAD)).toBeNull();
});

it('says why a connected source lists no access point instead of asking to add one', async () => {
  accessPoints(
    source(reading({ gaps: ['access-points-unavailable'], accessPoints: [] })),
    source(null, -58, { connectionId: 2, name: 'New router', collection: null }),
  );
  expect(
    await screen.findByText(
      'Synthetic controller: The access point list could not be read, so it is not known which ones there are.',
    ),
  ).toBeTruthy();
  expect(screen.getByText('New router')).toBeTruthy();
  expect(screen.queryByText(/An Omada or OpenWrt connection/)).toBeNull();
});

const devices = (more: object) => ({
  items: [],
  total: 1,
  registered: 1,
  page: 1,
  pageSize: 25,
  counts: {
    all: 1,
    online: 1,
    observed: 1,
    wifi: 0,
    wired: 0,
    attention: 0,
    onlineWifi: 0,
    onlineWired: 0,
    ...more,
  },
  attention: [],
});

it('accounts for the devices online that are neither on Wi-Fi nor on a cable', async () => {
  serve({ '/api/inventory/network-devices': devices({}) });
  render(
    <MemoryRouter>
      <DevicesStat />
    </MemoryRouter>,
  );
  expect(
    await screen.findByText('0 Wi-Fi · 0 wired online · 1 virtual or not informed'),
  ).toBeTruthy();
});

it('counts as failing only what is confirmed, and says how much is not', async () => {
  serve({
    '/api/inventory/network-devices': devices({}),
    '/api/inventory/impact': {
      generatedAt: 1,
      incidentId: null,
      failing: 2,
      unconfirmed: 2,
      causes: [],
      unexplained: [],
      unexplainedTotal: 0,
      unrelated: 0,
      nodes: [],
      gaps: [],
    },
  });
  render(
    <MemoryRouter>
      <AttentionLine />
    </MemoryRouter>,
  );
  expect(await screen.findByText('2 failures not confirmed')).toBeTruthy();
  expect(screen.queryByText(/failing check/)).toBeNull();
});

it.each([
  ['devices', DevicesStat],
  ['attention', AttentionLine],
])('loads the %s figure behind a skeleton, not a dash', (_, Figure) => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise<Response>(() => {})),
  );
  render(
    <MemoryRouter>
      <Figure />
    </MemoryRouter>,
  );
  expect(screen.getByRole('status').textContent).toBe('Loading...');
  expect(screen.queryByText('—')).toBeNull();
});
