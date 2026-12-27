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
/** The value of a labelled figure of an access point: a band, a signal level or the client count. */
const figure = (card: Awaited<ReturnType<typeof point>>, label: string) => {
  const found = card.getByText(label, { exact: false, selector: 'li, dt, p > span' });
  if (label === 'Wi-Fi clients') return found.previousElementSibling!.textContent;
  return (found.tagName === 'LI' ? found.lastElementChild : found.nextElementSibling)!.textContent;
};
/** The value and the line under it of one of the source's totals. */
const total = (label: string, index = 0) => {
  const name = screen.getAllByText(label, { selector: 'p' })[index]!;
  const value = name.nextElementSibling!;
  return [value.textContent, value.nextElementSibling!.textContent];
};

beforeEach(() => {
  setLocale('en');
});
afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

it('shows clients per access point, band and signal', async () => {
  serve([source()]);
  show();
  const hall = await point('Hall');
  expect(figure(hall, 'Wi-Fi clients')).toBe('1');
  expect(figure(hall, '5 GHz')).toBe('1');
  expect(figure(hall, '2.4 GHz')).toBe('0');
  expect(figure(hall, 'Good')).toBe('1');
  expect(figure(hall, 'Weak')).toBe('0');
  expect(total('Wi-Fi clients')).toEqual(['1', '2 wired · 3 in all']);
  expect(total('Access points')).toEqual(['1 of 2', '1 disconnected']);
  expect(total('With weak signal')).toEqual(['0', '-70 dBm or weaker']);
  expect(screen.getByText(/good above -60 dBm, fair from -60 to -69, weak at -70/)).toBeTruthy();

  fireEvent.click(hall.getByRole('button', { name: 'Clients of Hall (1)' }));
  expect(hall.getByText('synthetic-phone')).toBeTruthy();
  expect(hall.getByText(/5 GHz · -58 dBm · 192\.0\.2\.21/)).toBeTruthy();
});

it('lists the connected access points before the others', async () => {
  serve([
    source({
      collection: {
        attemptedAt: readAt,
        failure: null,
        current: true,
        reading: { ...reading, accessPoints: [reading.accessPoints[1]!, reading.accessPoints[0]!] },
      },
    }),
  ]);
  show();
  await point('Hall');
  const list = screen.getByRole('list', { name: /access points/i });
  const names = within(list)
    .getAllByRole('heading')
    .map((heading) => heading.textContent);
  expect(names).toEqual(['Hall', 'Shed']);
});

it('does not count a disconnected access point with nobody listed as zero', async () => {
  serve([source()]);
  show();
  const shed = await point('Shed');
  expect(figure(shed, 'Wi-Fi clients')).toBe('—');
  expect(shed.getByText('Disconnected')).toBeTruthy();
  expect(shed.getByText(/Not connected does not mean zero/)).toBeTruthy();
  expect(shed.queryByRole('button')).toBeNull();
  expect(shed.queryByRole('list', { name: 'Clients per band' })).toBeNull();
});

it('keeps a measured zero of a connected access point', async () => {
  serve([
    source({
      clients: [],
      collection: collected({
        connected: 2,
        wireless: 0,
        accessPoints: [{ id: 'ap-hall', name: 'Hall', state: 'connected', clients: counts }],
      }),
    }),
  ]);
  show();
  const hall = await point('Hall');
  expect(figure(hall, 'Wi-Fi clients')).toBe('0');
  expect(total('Wi-Fi clients')[0]).toBe('0');
  expect(total('With weak signal')[0]).toBe('0');
  expect(total('Access points')).toEqual(['1 of 1', 'All connected.']);
});

it('counts radios of a source that never says whether they are up, without a fault', async () => {
  serve([
    source({
      collection: collected({
        accessPoints: [
          { id: 'wifi1', name: 'wifi1', state: 'unknown', clients: { ...counts, '5': 1 } },
        ],
      }),
    }),
  ]);
  show();
  await point('wifi1');
  expect(total('Access points')).toEqual(['1', 'State not reported by this source.']);
});

const heard = (id: number, signalDbm: number | null) => ({
  ...source().clients[0]!,
  id,
  signalDbm,
  signalPercent: null,
});

it('splits signals at -60 and -70 dBm and keeps a client without dBm out of all three', async () => {
  serve([
    source({
      clients: [heard(1, -59), heard(2, -60), heard(3, -69), heard(4, -70), heard(5, null)],
      collection: collected({
        wireless: 6,
        accessPoints: [
          { id: 'ap-hall', name: 'Hall', state: 'connected', clients: { ...counts, '5': 6 } },
        ],
      }),
    }),
  ]);
  show();
  const hall = await point('Hall');
  // One client was counted and not listed, so each band is at least what is shown.
  expect(figure(hall, 'Good')).toBe('≥ 1');
  expect(figure(hall, 'Fair')).toBe('≥ 2');
  expect(figure(hall, 'Weak')).toBe('≥ 1');
  expect(hall.getByText('1 without a signal in dBm · 5 of 6 clients listed')).toBeTruthy();
  expect(total('With weak signal')).toEqual([
    '≥ 1',
    '-70 dBm or weaker · 1 without a signal in dBm',
  ]);
});

it('reports no weak signal count when no client states dBm', async () => {
  serve([source({ clients: [heard(1, null)] })]);
  show();
  const hall = await point('Hall');
  expect(hall.getByText('Signal not reported in dBm.')).toBeTruthy();
  expect(hall.queryByText('Good')).toBeNull();
  expect(total('With weak signal')).toEqual(['—', 'Signal not reported in dBm.']);
});

it('adds the figure a kind of connection brings, and keeps what sits below the access points', async () => {
  serve([source()]);
  render(
    <MemoryRouter>
      <WifiView figure={(item) => <p>Figure of {item.provider}</p>}>
        <p>Equipment</p>
      </WifiView>
    </MemoryRouter>,
  );
  expect(await screen.findByText('Figure of synthetic')).toBeTruthy();
  expect(screen.getByText('Equipment')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Collection settings' }).getAttribute('href')).toBe(
    '/network/devices',
  );
});

it('asks for consent before anything is collected', async () => {
  const sent = serve([source({ individual: false, collection: null, clients: [], records: 0 })]);
  show();
  expect(await screen.findByText(/Individual collection is off/)).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Hall' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Turn on collection: Synthetic controller' }));
  const dialog = await screen.findByRole('dialog');
  expect(sent.some((request) => request.method === 'PUT')).toBe(false);
  fireEvent.click(
    within(dialog).getByRole('button', { name: 'Turn on collection: Synthetic controller' }),
  );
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
  await screen.findByRole('heading', { level: 2, name: 'Radios unread' });
  expect(total('Wi-Fi clients')).toEqual(['1', 'Wired devices are not visible to this source.']);
  expect(
    screen.getByText('Wi-Fi could not be read from this source, so nothing is counted.'),
  ).toBeTruthy();
  expect(screen.queryByText(/wired · /)).toBeNull();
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
  expect(total('Wi-Fi clients', 0)).toEqual(['≥ 1', '≥ 2 wired · ≥ 3 in all']);
  expect(total('Wi-Fi clients', 1)).toEqual(['—', 'Not counted in this reading.']);
  expect(total('With weak signal', 1)).toEqual(['—', 'Not counted in this reading.']);
});

it('does not say there is no access point when the list could not be read', async () => {
  serve([
    source({
      clients: [],
      collection: collected({
        gaps: ['access-points-unavailable'],
        connected: 3,
        wired: 3,
        wireless: 0,
        accessPoints: [],
      }),
    }),
  ]);
  show();
  expect(
    await screen.findByText(
      'The access point list could not be read, so it is not known which ones there are.',
    ),
  ).toBeTruthy();
  expect(screen.queryByText('The source reported no access point.')).toBeNull();
});

it('marks clients with no access point as a floor when the reading is partial', async () => {
  serve([source({ collection: collected({ gaps: ['truncated'], unattributed: 4 }) })]);
  show();
  expect(await screen.findByText('Wi-Fi clients with no access point reported: ≥ 4')).toBeTruthy();
});

it.each([
  [1, 'desconectado'],
  [2, 'desconectados'],
] as const)('agrees the Portuguese count of %i access points %s', async (down, word) => {
  setLocale('pt-BR');
  const points = Array.from({ length: down }, (_, index) => ({
    id: `ap-${index}`,
    name: `Ponto ${index}`,
    state: 'disconnected' as const,
    clients: counts,
  }));
  serve([source({ clients: [], collection: collected({ accessPoints: points }) })]);
  show();
  expect(await screen.findByText(`${down} ${word}`)).toBeTruthy();
});

it('names the source in each consent button, so two are told apart', async () => {
  const off = { individual: false, collection: null, clients: [], records: 0 };
  const sent = serve([
    source({ ...off, name: 'Site A' }),
    source({ ...off, connectionId: 2, name: 'Site B' }),
  ]);
  show();
  expect(await screen.findByRole('button', { name: 'Turn on collection: Site B' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Turn on collection: Site A' }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Turn on collection: Site A' }));
  await waitFor(() =>
    expect(sent.some((request) => request.path === '/api/inventory/network-sources/1')).toBe(true),
  );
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
