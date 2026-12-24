// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { NetworkReading, WifiSource } from '@homora/contracts';
import { setLocale } from '@/i18n';
import { queryClient } from '@/lib/server-state';
import { WifiView } from './wifi-view';

const readAt = Date.parse('2026-01-01T10:00:00.000Z');
const counts = { '2.4': 0, '5': 0, '6': 0, unknown: 0 };

const reading = {
  observedAt: readAt,
  gaps: [],
  connected: 3,
  wired: 2,
  wireless: 1,
  unattributed: 0,
  accessPoints: [
    { id: 'ap-hall', name: 'Hall', state: 'connected', clients: { ...counts, '5': 1 } },
    { id: 'ap-shed', name: 'Shed', state: 'disconnected', clients: counts },
  ],
} satisfies NetworkReading;

const source = (more: Partial<WifiSource> = {}): WifiSource => ({
  connectionId: 1,
  name: 'Synthetic controller',
  provider: 'synthetic',
  collects: true,
  individual: true,
  records: 1,
  collection: { attemptedAt: readAt, failure: null, current: true, reading },
  clients: [
    {
      id: 1,
      accessPointId: 'ap-hall',
      hostname: 'synthetic-phone',
      address: '192.0.2.21',
      mac: '00:00:5e:00:53:01',
      band: '5',
      signalDbm: -58,
      signalPercent: 80,
      device: null,
    },
  ],
  ...more,
});

function serve(sources: WifiSource[] | 'error') {
  const sent: { path: string; method: string; body?: unknown }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init?: RequestInit) => {
      const { pathname } = new URL(input, 'http://localhost');
      sent.push({
        path: pathname,
        method: init?.method ?? 'GET',
        body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
      });
      if (pathname === '/api/inventory/network-wifi' && sources !== 'error')
        return Response.json({ sources });
      if (pathname === '/api/inventory/network-sources/1') return Response.json({ ok: true });
      return Response.json({ error: 'internal-error' }, { status: 500 });
    }),
  );
  return sent;
}

const show = () =>
  render(
    <MemoryRouter>
      <WifiView />
    </MemoryRouter>,
  );
const point = async (name: string) =>
  within((await screen.findByRole('heading', { name })).closest('li')!);
const figure = (card: Awaited<ReturnType<typeof point>>, label: string) =>
  card.getByText(label).nextElementSibling!.textContent;

beforeEach(() => {
  setLocale('en');
});
afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

it('shows clients per access point and band, a measured zero included', async () => {
  serve([source()]);
  show();
  const hall = await point('Hall');
  expect(figure(hall, 'Wi-Fi clients')).toBe('1');
  expect(figure(hall, '5 GHz')).toBe('1');
  const shed = await point('Shed');
  expect(figure(shed, 'Wi-Fi clients')).toBe('0');
  expect(shed.getByText('Disconnected')).toBeTruthy();
  expect(shed.queryByRole('button')).toBeNull();

  fireEvent.click(hall.getByRole('button', { name: 'Clients of Hall (1)' }));
  expect(hall.getByText('synthetic-phone')).toBeTruthy();
  expect(hall.getByText(/5 GHz · -58 dBm · 192\.0\.2\.21/)).toBeTruthy();
});

it('asks for consent before anything is collected', async () => {
  const sent = serve([source({ individual: false, collection: null, clients: [], records: 0 })]);
  show();
  expect(await screen.findByText(/Individual collection is off/)).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Hall' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Turn on collection' }));
  const dialog = await screen.findByRole('dialog');
  expect(sent.some((request) => request.method === 'PUT')).toBe(false);
  fireEvent.click(within(dialog).getByRole('button', { name: 'Turn on collection' }));
  await waitFor(() =>
    expect(sent.find((request) => request.method === 'PUT')?.body).toEqual({
      individual: true,
      erase: false,
    }),
  );
});

it('keeps an old reading on screen and says why the newer attempt failed', async () => {
  serve([
    source({
      collection: { attemptedAt: readAt + 60_000, failure: 'refused', current: false, reading },
    }),
  ]);
  show();
  expect((await screen.findByRole('alert')).textContent).toMatch(/refused to list clients/);
  expect(screen.getByText(/^Out of date: last read/)).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Hall' })).toBeTruthy();
});

const collected = (more: Partial<NetworkReading>) => ({
  attemptedAt: readAt,
  failure: null,
  current: true,
  reading: { ...reading, ...more },
});

it('never counts wired devices a source cannot see, nor Wi-Fi it could not read', async () => {
  serve([
    source({ collection: collected({ connected: null, wired: null, wireless: 1 }) }),
    source({
      connectionId: 2,
      name: 'Radios unread',
      clients: [],
      collection: collected({
        gaps: ['access-points-unavailable'],
        connected: null,
        wired: null,
        wireless: null,
        accessPoints: [],
      }),
    }),
  ]);
  show();
  expect(
    await screen.findByText(
      '1 connected on Wi-Fi. This source does not see which wired devices are connected.',
    ),
  ).toBeTruthy();
  expect(
    screen.getByText('Wi-Fi could not be read from this source, so nothing is counted.'),
  ).toBeTruthy();
  expect(screen.queryByText(/wired$/)).toBeNull();
  expect(screen.queryByText('The source reported no access point.')).toBeNull();
});

it('marks partial counts as floors and uncounted ones with a dash', async () => {
  serve([
    source({
      collection: {
        attemptedAt: readAt,
        failure: null,
        current: true,
        reading: { ...reading, gaps: ['truncated'] },
      },
    }),
    source({
      connectionId: 2,
      name: 'History off',
      clients: [],
      collection: {
        attemptedAt: readAt,
        failure: null,
        current: true,
        reading: {
          ...reading,
          gaps: ['collection-disabled'],
          connected: 0,
          wired: 0,
          wireless: 0,
          accessPoints: [{ id: 'ap-x', name: 'Attic', state: 'connected', clients: counts }],
        },
      },
    }),
  ]);
  show();
  expect(figure(await point('Hall'), 'Wi-Fi clients')).toBe('≥ 1');
  expect(screen.getByText(/more clients than Homora reads/)).toBeTruthy();
  expect(figure(await point('Attic'), 'Wi-Fi clients')).toBe('—');
  expect(screen.getByText(/so an empty list is not a zero/)).toBeTruthy();
  expect(screen.queryByText(/^0 connected/)).toBeNull();
});

it('offers an honest alternative with no compatible source', async () => {
  serve([]);
  show();
  expect(
    await screen.findByText(/No connection here reports clients per access point/),
  ).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Manage integrations' })).toBeTruthy();
});

it('says that the view could not be read', async () => {
  serve('error');
  show();
  expect(await screen.findByText('Clients per access point could not be read.')).toBeTruthy();
});
