// @vitest-environment happy-dom
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { NetworkPage } from './network-page';
import { setLocale } from '@/i18n';
import { queryClient } from '@/lib/server-state';

const noIncidents = { generatedAt: 1, periodDays: 7, items: [], truncated: false };
const connection = (id: number, type: string, name: string) => ({
  id,
  type,
  name,
  url: 'https://service.example.test',
  allowPrivate: false,
  hasSecret: true,
  hasCa: false,
});

function answer(responses: Record<string, unknown>) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string) => {
      const path = new URL(input, 'http://localhost').pathname;
      return path in responses
        ? Response.json(responses[path])
        : Response.json({ error: 'internal-error' }, { status: 500 });
    }),
  );
}
const show = (section?: string) =>
  render(
    <MemoryRouter>
      <NetworkPage section={section} onOpenMap={() => {}} />
    </MemoryRouter>,
  );

beforeEach(() => {
  setLocale('en');
});
afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

const noImpact = {
  generatedAt: 1,
  incidentId: null,
  failing: 0,
  unconfirmed: 0,
  causes: [],
  unexplained: [],
  unexplainedTotal: 0,
  unrelated: 0,
  nodes: [],
  gaps: [],
};

const base = {
  '/api/inventory/impact': noImpact,
  '/api/widget-sources/monitoring/connectivity': { generatedAt: 1, items: [], total: 0 },
  '/api/widget-sources/monitoring/incidents': noIncidents,
  '/api/integrations/catalog': [
    { type: 'omada', label: 'TP-Link Omada', capabilities: ['network-summary'] },
    { type: 'speedtest-tracker', label: 'Speedtest', capabilities: ['speedtest-results'] },
  ],
};

it('works with no integration and says how to add a reference', async () => {
  answer({ ...base, '/api/connections': [] });
  show();
  expect(await screen.findByText('No connectivity reference yet')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Open probes' }).getAttribute('href')).toBe(
    '/manage/probes',
  );
  expect(
    await screen.findByText(/No Omada, OpenWrt, MikroTik, UniFi or OPNsense connection/),
  ).toBeTruthy();
  expect(screen.getByText('No Speedtest Tracker connection.')).toBeTruthy();
  expect(await screen.findByText('Nothing is failing right now.')).toBeTruthy();
});

const guideWith = (done: string[], dismissed = false) => ({
  dismissed,
  steps: ['internet', 'source', 'devices', 'names', 'entry', 'house'].map((id) => ({
    id,
    done: done.includes(id),
    skipped: false,
  })),
});

it('opens a page with nothing set up on the guide, with what is failing still in sight', async () => {
  answer({ ...base, '/api/connections': [], '/api/inventory/network-guide': guideWith([]) });
  show();
  expect(await screen.findByRole('region', { name: 'Set up your network' })).toBeTruthy();
  expect(await screen.findByText('Nothing is failing right now.')).toBeTruthy();
  expect(screen.queryByText('No connectivity reference yet')).toBeNull();
});

it('keeps the figures below the guide once something is set up, and without it when hidden', async () => {
  answer({
    ...base,
    '/api/connections': [],
    '/api/inventory/network-guide': guideWith(['internet']),
  });
  show();
  expect(await screen.findByRole('region', { name: 'Set up your network' })).toBeTruthy();
  expect(await screen.findByText('No connectivity reference yet')).toBeTruthy();
  cleanup();
  queryClient.clear();
  answer({ ...base, '/api/connections': [], '/api/inventory/network-guide': guideWith([], true) });
  show();
  expect(await screen.findByText('No connectivity reference yet')).toBeTruthy();
  expect(screen.queryByRole('region', { name: 'Set up your network' })).toBeNull();
  expect(screen.getByRole('button', { name: 'How to use' })).toBeTruthy();
});

it('keeps the healthy source when another one fails', async () => {
  answer({
    ...base,
    '/api/connections': [
      connection(1, 'omada', 'Controller'),
      connection(2, 'speedtest-tracker', 'Speed'),
    ],
    '/api/connections/2/data': {
      data: { download: '98.77 Mbps', upload: '18.77 Mbps', ping: 0, testedAt: null },
      checkedAt: '2026-01-01T10:00:00.000Z',
    },
  });
  show();
  expect(await screen.findByText('98.77 Mbps')).toBeTruthy();
  expect(screen.getByText('0 ms')).toBeTruthy();
  // Said on the figure at the top and again beside the full reading.
  expect(screen.getAllByText(/The time of the test was not reported/)).toHaveLength(2);
  expect(await screen.findByText('This connection did not answer.')).toBeTruthy();
});

it('marks the current view and says what traffic needs when no source has it', async () => {
  answer({
    ...base,
    '/api/network-traffic/sources': { sources: [] },
    '/api/inventory/network-consumers': { period: '24h', sources: [] },
  });
  setLocale('pt-BR');
  show('traffic');
  expect(screen.getByRole('link', { name: 'Tráfego' }).getAttribute('aria-current')).toBe('page');
  expect(await screen.findByText('Sem fonte para esta visão')).toBeTruthy();
  expect(
    await screen.findByText(/Nenhuma conexão aqui informa o tráfego por cliente/),
  ).toBeTruthy();
  expect(
    screen.getByRole('link', { name: 'Histórico de testes de velocidade' }).getAttribute('href'),
  ).toBe('/network/internet');
});

it('has a device view that works before any integration', async () => {
  answer({
    ...base,
    '/api/inventory/network-devices': {
      items: [],
      total: 0,
      registered: 0,
      page: 1,
      pageSize: 25,
      counts: {
        all: 0,
        online: 0,
        wifi: 0,
        wired: 0,
        attention: 0,
        onlineWifi: 0,
        onlineWired: 0,
        observed: 0,
      },
      attention: [],
    },
    '/api/inventory/network-sources': { sources: [], unlinked: [] },
  });
  show('devices');
  expect(screen.getByRole('link', { name: 'Devices' }).getAttribute('aria-current')).toBe('page');
  expect(await screen.findByText(/No devices yet/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Add device' })).toBeTruthy();
});

it('shows no figure for devices online when none has a current reading', async () => {
  answer({
    ...base,
    '/api/connections': [],
    '/api/inventory/network-devices': {
      items: [],
      total: 3,
      registered: 3,
      page: 1,
      pageSize: 25,
      counts: {
        all: 3,
        online: 0,
        wifi: 3,
        wired: 0,
        attention: 0,
        onlineWifi: 0,
        onlineWired: 0,
        observed: 0,
      },
      attention: [],
    },
  });
  show();
  const online = await screen.findByRole('link', { name: 'Devices online' });
  const card = online.closest('h2')!.parentElement!;
  expect(await within(card).findByText('No device has a current reading.')).toBeTruthy();
  expect(within(card).getByText('—')).toBeTruthy();
  expect(within(card).queryByText('0')).toBeNull();
});

it('leads with the internet traffic when a source records it, and says it is an average', async () => {
  const at = Date.parse('2026-01-01T10:00:00.000Z');
  const source = {
    connectionId: 1,
    name: 'Synthetic router',
    provider: 'openwrt',
    collects: true,
    recording: true,
    devices: [{ device: 'eth1', names: ['wan'], skipped: null }],
    attemptedAt: at,
    failure: null,
  };
  answer({
    ...base,
    '/api/connections': [],
    '/api/network-traffic/sources': { sources: [source] },
    '/api/network-traffic': {
      period: '1h',
      from: at - 60_000,
      to: at + 60_000,
      stepMs: 60_000,
      rxBytes: 60_000_000,
      txBytes: 0,
      coveredMs: 60_000,
      // Eight million bits received in each second of one minute; the other was not measured.
      points: [
        { at: at - 60_000, coveredMs: 0, rxBytes: null, txBytes: null },
        { at, coveredMs: 60_000, rxBytes: 60_000_000, txBytes: 0 },
      ],
    },
  });
  show();
  expect(await screen.findByRole('heading', { name: 'Internet traffic' })).toBeTruthy();
  expect(await screen.findByText(/average of the minute from/)).toBeTruthy();
  expect(screen.getByRole('img', { name: /1 interval not measured/ })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Show the rates as a table' })).toBeTruthy();
});

const at = Date.parse('2026-01-01T10:00:00.000Z');
const router = (connectionId: number, name: string, device: string, label: string, more = {}) => ({
  connectionId,
  name,
  provider: 'openwrt',
  collects: true,
  recording: true,
  devices: [{ device, names: [label], skipped: null }],
  attemptedAt: at,
  failure: null,
  ...more,
});
const oneMinute = (txBytes: number | null) => ({
  period: '1h',
  from: at,
  to: at + 60_000,
  stepMs: 60_000,
  rxBytes: 60_000_000,
  txBytes,
  coveredMs: 60_000,
  points: [{ at, coveredMs: 60_000, rxBytes: 60_000_000, txBytes }],
});

it('does not take a failed read of the traffic sources for having none', async () => {
  answer({ ...base, '/api/connections': [] });
  show();
  expect(await screen.findByText('Traffic sources could not be read.')).toBeTruthy();
  // The references stay below with the rest, not in the place of the traffic.
  const more = screen.getByRole('region', { name: 'References, connections and recent incidents' });
  expect(await within(more).findByText('No connectivity reference yet')).toBeTruthy();
});

it.each([
  ['a name that only starts alike', router(1, 'Guest', 'eth9', 'wanted')],
  ['a source that stopped', router(1, 'Old', 'eth9', 'wan', { recording: false })],
])('leads with the internet interface being read, not %s', async (_case, other) => {
  answer({
    ...base,
    '/api/connections': [],
    '/api/network-traffic/sources': {
      sources: [other, router(2, 'Synthetic router', 'eth1', 'wan6')],
    },
    '/api/network-traffic': oneMinute(0),
  });
  show();
  expect(await screen.findByRole('heading', { name: 'Internet traffic' })).toBeTruthy();
  expect(screen.getByText('Synthetic router')).toBeTruthy();
});

it('does not show an upload nobody measured as zero', async () => {
  answer({
    ...base,
    '/api/connections': [],
    '/api/network-traffic/sources': { sources: [router(1, 'Synthetic router', 'eth1', 'wan')] },
    '/api/network-traffic': oneMinute(null),
  });
  show();
  const upload = (await screen.findByText('Upload:', { exact: false })).parentElement!;
  expect(upload.textContent).toContain('Not measured');
  expect(upload.textContent).not.toContain('0 Mbps');
});
