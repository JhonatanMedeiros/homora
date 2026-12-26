// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ConsumerSource, TrafficHistory, TrafficSource } from '@homora/contracts';
import { setLocale } from '@/i18n';
import { queryClient } from '@/lib/server-state';
import { TopConsumers } from './top-consumers';
import { trafficDeviceLabel } from './traffic-series';
import { TrafficView } from './traffic-view';

const now = Date.parse('2026-01-01T10:00:00.000Z');
const minute = 60_000;

const source = (more: Partial<TrafficSource> = {}): TrafficSource => ({
  connectionId: 1,
  name: 'Synthetic router',
  provider: 'openwrt',
  collects: true,
  recording: true,
  devices: [
    { device: 'br-lan', names: ['lan'], skipped: null },
    { device: 'eth1', names: ['wan', 'wan6'], skipped: null },
  ],
  truncated: false,
  attemptedAt: now,
  failure: null,
  ...more,
});

/** 7.5 MB in one minute is 1 Mbps; the middle point was not measured. */
const history: TrafficHistory = {
  period: '24h',
  from: now - 3 * minute,
  to: now,
  stepMs: minute,
  points: [
    { at: now - 3 * minute, rxBytes: 7_500_000, txBytes: 0, coveredMs: minute },
    { at: now - 2 * minute, rxBytes: null, txBytes: null, coveredMs: 0 },
    { at: now - minute, rxBytes: 0, txBytes: 0, coveredMs: minute },
  ],
  rxBytes: 7_500_000,
  txBytes: 0,
  coveredMs: 2 * minute,
};

type Answers = {
  sources?: TrafficSource[];
  history?: TrafficHistory;
  consumers?: ConsumerSource[];
};

function serve(answers: Answers) {
  const sent: { path: string; search: string; method: string; body?: unknown }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init?: RequestInit) => {
      const { pathname, search } = new URL(input, 'http://localhost');
      sent.push({
        path: pathname,
        search,
        method: init?.method ?? 'GET',
        body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
      });
      if (pathname === '/api/network-traffic/sources' && answers.sources)
        return Response.json({ sources: answers.sources });
      if (pathname === '/api/network-traffic' && answers.history)
        return Response.json(answers.history);
      if (pathname === '/api/inventory/network-consumers' && answers.consumers)
        return Response.json({ period: '24h', sources: answers.consumers });
      if (init?.method === 'PUT') return Response.json({ ok: true });
      return Response.json({ error: 'internal-error' }, { status: 500 });
    }),
  );
  return sent;
}

const show = (view = <TrafficView />) => render(<MemoryRouter>{view}</MemoryRouter>);
const figure = (label: string) => screen.getByText(label).nextElementSibling!.textContent;
const detail = (label: string) =>
  screen.getByText(label).nextElementSibling!.nextElementSibling!.textContent;

beforeEach(() => {
  setLocale('en');
});
afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

it('reads the WAN interface first and keeps a gap apart from a measured zero', async () => {
  const sent = serve({ sources: [source()], history });
  show();
  const chart = await screen.findByRole('img', { name: /received and sent rate/i });
  expect(sent.find((call) => call.path === '/api/network-traffic')!.search).toContain(
    'device=eth1',
  );
  expect(figure('Received in the period')).toBe('7.5 MB');
  expect(detail('Received in the period')).toBe('0 B sent');
  // Rounded down: two of three minutes are 66%, and the hole is counted and timed.
  expect(figure('Part of the period measured')).toBe('66%');
  expect(detail('Part of the period measured')).toBe(
    '1 stretch without a measurement, 1 min in all.',
  );
  // The last minute measured moved nothing: a zero, with its time.
  await waitFor(() => expect(figure('Received, last measured minute')).toBe('0 Mbps'));
  expect(detail('Received, last measured minute')).toMatch(/^at /);
  expect(screen.getByText('Highest 1 min average: 1 Mbps received, 0 Mbps sent.')).toBeTruthy();
  expect(
    screen.getByText(/Over the measured time, 0\.5 Mbps received and 0 Mbps sent/),
  ).toBeTruthy();
  // The missing minute is a shaded column with no bar in it.
  expect(chart.querySelectorAll('rect.fill-muted')).toHaveLength(1);
  expect(chart.querySelectorAll('rect.fill-accent-text')).toHaveLength(2);
  fireEvent.click(screen.getByRole('button', { name: 'Show the rates as a table' }));
  const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
  expect(rows.map((row) => within(row).getAllByRole('cell')[1]!.textContent)).toEqual([
    '1 Mbps',
    'Not measured',
    '0 Mbps',
  ]);
});

it('loads the last measured minute behind a skeleton, not a dash', async () => {
  serve({ sources: [source()], history });
  const base = globalThis.fetch;
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string) =>
      input.includes('period=1h') ? new Promise<Response>(() => {}) : base(input),
    ),
  );
  show();
  await screen.findByText('Received in the period');
  // One for each direction.
  expect(screen.getAllByRole('status')).toHaveLength(2);
  expect(screen.queryByText('Received, last measured minute')).toBeNull();
});

it('does not say there was no gap when a shorter one left the period incomplete', async () => {
  const points = history.points.map((value) => ({
    ...value,
    rxBytes: 0,
    txBytes: 0,
    coveredMs: minute / 2,
  }));
  serve({ sources: [source()], history: { ...history, points, coveredMs: 1.5 * minute } });
  show();
  await screen.findByRole('img', { name: /received and sent rate/i });
  expect(figure('Part of the period measured')).toBe('50%');
  expect(detail('Part of the period measured')).toBe(
    'No 1 min step is wholly without a measurement.',
  );
});

it('asks for the chosen period and says when nothing was measured', async () => {
  const sent = serve({
    sources: [source()],
    history: { ...history, points: [], rxBytes: null, txBytes: null, coveredMs: 0 },
  });
  show();
  expect(await screen.findByText(/Nothing was measured in this period/)).toBeTruthy();
  expect(screen.queryByText('Received in the period')).toBeNull();
  fireEvent.click(screen.getByRole('radio', { name: '7 d' }));
  await waitFor(() => expect(sent.some((call) => call.search.includes('period=7d'))).toBe(true));
});

it('records only after a person confirms', async () => {
  const sent = serve({ sources: [source({ recording: false, devices: [], attemptedAt: null })] });
  show();
  expect(await screen.findByText(/Recording is off/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Start recording: Synthetic router' }));
  expect(sent.some((call) => call.method === 'PUT')).toBe(false);
  fireEvent.click(
    within(await screen.findByRole('dialog')).getByRole('button', {
      name: 'Start recording: Synthetic router',
    }),
  );
  await waitFor(() =>
    expect(sent.find((call) => call.method === 'PUT')).toMatchObject({
      path: '/api/network-traffic/sources/1',
      body: { recording: true, erase: false },
    }),
  );
});

it('says when a reading failed, is old or added nothing', async () => {
  serve({
    sources: [
      source({
        failure: 'auth',
        devices: [{ device: 'eth1', names: ['wan'], skipped: 'reset' }],
      }),
      source({ connectionId: 2, name: 'Second', attemptedAt: 1, devices: [] }),
    ],
  });
  show();
  expect(await screen.findByText(/rejected the credential/)).toBeTruthy();
  expect(screen.getByText(/the counter started over/)).toBeTruthy();
  expect(screen.getByText(/Out of date/)).toBeTruthy();
  expect(await screen.findByText('The traffic history could not be read.')).toBeTruthy();
});

it('keeps what goes between the figures and the recording while the sources are unread', async () => {
  serve({});
  show(
    <TrafficView>
      <p>Below the figures</p>
    </TrafficView>,
  );
  expect(screen.getByText('Below the figures')).toBeTruthy();
  expect(await screen.findByText('Traffic sources could not be read.')).toBeTruthy();
});

it('offers to stop and to erase a recorded source, and says it is on', async () => {
  serve({ sources: [source()], history });
  show();
  expect(await screen.findByText('Recording is on.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Stop recording: Synthetic router' })).toBeTruthy();
  expect(
    screen.getByRole('button', { name: 'Erase traffic history: Synthetic router' }),
  ).toBeTruthy();
});

it('says that nothing was measured in the last hour rather than showing an old rate', async () => {
  serve({
    sources: [source()],
    history: { ...history, points: [{ ...history.points[1]! }] },
  });
  show();
  await waitFor(() => expect(figure('Sent, last measured minute')).toBe('—'));
  expect(detail('Sent, last measured minute')).toBe('Nothing measured in the last hour.');
});

it('says undocumented counters are off without calling the attempt a failure', async () => {
  serve({
    sources: [source({ failure: 'turned-off', devices: [] })],
    history,
  });
  show();
  const status = await screen.findByText(/not supported until undocumented readings are turned on/);
  expect(status.getAttribute('role')).toBe('status');
  expect(screen.queryByRole('alert')).toBeNull();
});

it('explains what traffic needs when no source can report it', async () => {
  serve({ sources: [] });
  show();
  expect(await screen.findByText(/An OpenWrt, MikroTik or OPNsense connection can/)).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Manage integrations' })).toBeTruthy();
});

const consumers = (more: Partial<ConsumerSource> = {}): ConsumerSource => ({
  connectionId: 1,
  name: 'Synthetic router',
  provider: 'openwrt',
  individual: true,
  collects: true,
  records: 2,
  collection: null,
  state: 'measured',
  clients: 12,
  items: [
    {
      id: 1,
      hostname: 'synthetic-phone',
      mac: '00:00:5e:00:53:01',
      device: null,
      downloadBytes: 2_000_000,
      uploadBytes: 0,
    },
    {
      id: 2,
      hostname: null,
      mac: null,
      device: {
        uid: 'synthetic-uid',
        name: 'Synthetic laptop',
        icon: '',
        linkType: 'wifi',
        deviceType: null,
      },
      downloadBytes: 10,
      uploadBytes: 5,
    },
  ],
  ...more,
});

it('lists the largest clients of a source and links the ones that are devices', async () => {
  serve({ consumers: [consumers()] });
  show(<TopConsumers />);
  const list = await screen.findByRole('list', { name: 'Top consumers of Synthetic router' });
  expect(within(list).getByText('2 MB downloaded · 0 B uploaded')).toBeTruthy();
  expect(within(list).getByRole('link', { name: 'Synthetic laptop' }).getAttribute('href')).toBe(
    '/network/devices/synthetic-uid',
  );
  expect(screen.getByText('Showing the 2 largest of 12 clients.')).toBeTruthy();
});

it.each([
  ['off', /Individual collection is off/],
  ['waiting', /Waiting for two readings/],
  ['unreported', /has not reported per-client counters/],
] as const)('says why a source that is %s lists no client', async (state, text) => {
  serve({
    consumers: [consumers({ state, individual: state !== 'off', clients: 0, items: [] })],
  });
  show(<TopConsumers />);
  expect(await screen.findByText(text)).toBeTruthy();
  expect(screen.queryByRole('list', { name: /Top consumers of/ })).toBeNull();
});

it('shows a notice in English and Brazilian Portuguese when the device limit cuts interfaces', async () => {
  serve({ sources: [source({ truncated: true })], history });
  show();
  expect(
    await screen.findByText(
      'This source reported more than 16 interfaces. Only the first 16 are recorded (WAN interfaces first).',
    ),
  ).toBeTruthy();
  cleanup();
  setLocale('pt-BR');
  queryClient.clear();
  serve({ sources: [source({ truncated: true })], history });
  show();
  expect(
    await screen.findByText(
      'Esta fonte informou mais de 16 interfaces. Só as 16 primeiras são registradas (interfaces WAN primeiro).',
    ),
  ).toBeTruthy();
});

const label = (device: string, names: string[]) =>
  trafficDeviceLabel({ device, names, skipped: null });

it('names an interface without the id its source uses instead of a device name', () => {
  expect(label('igc0', ['WAN'])).toBe('igc0 (WAN)');
  expect(label('br-lan', [])).toBe('br-lan');
  expect(label('*1', ['ether1'])).toBe('ether1');
  expect(label('33333333-3333-4333-8333-333333333333:wan1', ['wan1'])).toBe('wan1');
});
