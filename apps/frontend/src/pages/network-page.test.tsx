// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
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
  expect(await screen.findByText(/No Omada or OpenWrt connection/)).toBeTruthy();
  expect(screen.getByText('No Speedtest Tracker connection.')).toBeTruthy();
  expect(await screen.findByText('Nothing is failing right now.')).toBeTruthy();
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
  expect(screen.getByText(/The time of the test was not reported/)).toBeTruthy();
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
    },
    '/api/inventory/network-sources': { sources: [], unlinked: [] },
  });
  show('devices');
  expect(screen.getByRole('link', { name: 'Devices' }).getAttribute('aria-current')).toBe('page');
  expect(await screen.findByText(/No devices yet/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Add device' })).toBeTruthy();
});
