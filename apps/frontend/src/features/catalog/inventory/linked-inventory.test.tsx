// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { queryClient } from '@/lib/server-state';
import { setLocale } from '@/i18n';
import { MonitorEquipment } from './linked-inventory';

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

it('names under each monitor only the equipment associated with it, reading once', async () => {
  setLocale('en');
  const items = [
    { monitorId: 1, assetUid: 'synthetic-nas', assetName: 'NAS' },
    { monitorId: 2, assetUid: 'synthetic-ups', assetName: 'UPS' },
  ];
  const fetched = vi.fn<() => Promise<object>>(async () => ({
    ok: true,
    status: 200,
    json: async () => ({ items }),
  }));
  vi.stubGlobal('fetch', fetched);
  render(
    <MemoryRouter>
      <MonitorEquipment monitorId={1} />
      <MonitorEquipment monitorId={3} />
    </MemoryRouter>,
  );
  const link = await screen.findByRole('link', { name: 'NAS' });
  expect(link.getAttribute('href')).toBe('/inventory/assets/synthetic-nas');
  expect(screen.queryByRole('link', { name: 'UPS' })).toBeNull();
  expect(screen.getAllByText(/Equipment/)).toHaveLength(1);
  expect(fetched).toHaveBeenCalledTimes(1);
});
