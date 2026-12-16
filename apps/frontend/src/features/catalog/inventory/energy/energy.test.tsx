// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { EnergyReport } from '@homora/contracts';
import { queryClient } from '@/lib/server-state';
import { setLocale } from '@/i18n/index';
import { InventoryScreen } from '../screen';

const report = {
  from: '2026-04-01',
  to: '2026-04-30',
  rows: [
    {
      assetUid: 'synthetic-nas-0001',
      name: 'NAS',
      kind: 'equipment',
      kWh: 72,
      costs: [{ currency: 'USD', amount: 64.8 }],
      countedDays: 30,
      missingDays: 2,
      unpricedDays: 0,
      includedIn: null,
      measured: { readOn: '2026-04-02', watts: '95' },
    },
    {
      assetUid: 'synthetic-server-0001',
      name: 'Server',
      kind: 'equipment',
      kWh: 0,
      costs: [],
      countedDays: 30,
      missingDays: 30,
      unpricedDays: 0,
      includedIn: null,
      measured: null,
    },
  ],
  total: { kWh: 72, costs: [{ currency: 'USD', amount: 64.8 }] },
} satisfies EnergyReport;

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

it('labels estimates and measurements apart and says when figures are missing', async () => {
  setLocale('en');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => ({
      ok: true,
      status: 200,
      json: async () => (url.includes('/report') ? report : { tariffs: [] }),
    })),
  );
  render(
    <MemoryRouter>
      <InventoryScreen view="energy" params={{}} navigate={vi.fn<() => void>()} />
    </MemoryRouter>,
  );
  expect(await screen.findByText(/Estimated: 72 kWh · \$64\.80/)).toBeTruthy();
  expect(screen.getByText(/Measured on Apr 2, 2026: 95 W/)).toBeTruthy();
  expect(screen.getByText('Days without figures: 2.')).toBeTruthy();
  // Nothing was typed for the server: unknown, never "0 kWh".
  expect(screen.getByText('No estimate: no consumption figures in this period.')).toBeTruthy();
  expect(screen.queryByText(/Estimated: 0 kWh/)).toBeNull();
  expect(screen.getByText('No rate yet. Energy is calculated, but not its cost.')).toBeTruthy();
});
