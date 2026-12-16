// @vitest-environment happy-dom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import type { ResponseOf } from '@homora/contracts';
import { setLocale } from '@/i18n/index';
import { CapacityMaintenance } from './capacity-maintenance';

const item: ResponseOf<typeof import('@homora/contracts').capacity.list>['series'][number] = {
  id: 'a1cf05d3-4fb7-4e0c-9d97-884dbd663b41',
  sourceKind: 'agent',
  sourceId: 'source',
  resourceKey: 'host',
  resourceName: 'Memory',
  metric: 'memory',
  unit: 'bytes',
  intervalMs: 60_000,
  freshness: 'fresh',
  lastAttemptAt: null,
  severity: 'critical',
  last: null,
  policy: null,
  ruleEnabled: true,
  maintenanceServiceId: null,
  maintenanceStatus: 'unconfigured',
};
function mockFetch(requests: { url: string; body: unknown }[]) {
  return (url: string, init?: RequestInit) => {
    if (url === '/api/services')
      return Promise.resolve(
        new Response(
          JSON.stringify([{ id: 5, name: 'Server', url: '', category: '', description: '' }]),
        ),
      );
    if (url === '/api/probes') return Promise.resolve(new Response('[]'));
    requests.push({ url, body: init?.body });
    return Promise.resolve(new Response(null, { status: 204 }));
  };
}

it('lets a person explicitly bind a metric to a monitor', async () => {
  setLocale('en');
  const requests: { url: string; body: unknown }[] = [];
  vi.stubGlobal('fetch', vi.fn(mockFetch(requests)));
  render(
    <CapacityMaintenance
      item={item}
      onError={() => {
        throw new Error('unexpected failure');
      }}
    />,
  );
  fireEvent.click(screen.getByRole('combobox', { name: 'Maintenance schedule' }));
  fireEvent.click(await screen.findByRole('option', { name: 'Server' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save maintenance link' }));
  await waitFor(() =>
    expect(requests).toContainEqual({
      url: `/api/capacity/series/${item.id}/maintenance`,
      body: JSON.stringify({ serviceId: 5 }),
    }),
  );
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Save maintenance link' }).hasAttribute('disabled'),
    ).toBe(false),
  );
});
