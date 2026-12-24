// @vitest-environment happy-dom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, it, vi } from 'vitest';
import { setLocale } from '@/i18n/index';
import { CapacityDetail } from './capacity-detail';
import { CapacityOverview } from './capacity-overview';

function mockFetch(requests: { url: string; method: string; body?: string }[]) {
  return (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    requests.push({ url, method, body: typeof init?.body === 'string' ? init.body : undefined });
    if (url === '/api/capacity/series' && method === 'POST')
      return Promise.resolve(
        new Response(JSON.stringify({ id: 'b9ef4ae8-d100-4ed8-9632-3da68ca8cc17' }), {
          status: 201,
        }),
      );
    if (url === '/api/capacity/series')
      return Promise.resolve(new Response(JSON.stringify({ series: [] })));
    if (url === '/api/discovery/sources')
      return Promise.resolve(
        new Response(
          JSON.stringify({
            sources: [
              {
                id: 'a'.repeat(32),
                name: 'Agent A',
                revoked: 0,
                createdAt: 1,
                receivedAt: null,
                stale: false,
              },
            ],
          }),
        ),
      );
    if (url === '/api/connections') return Promise.resolve(new Response('[]'));
    return Promise.resolve(new Response('{}', { status: 404 }));
  };
}

const isCreateRequest = (request: { url: string; method: string }) =>
  request.url === '/api/capacity/series' && request.method === 'POST';

it('adds an explicitly selected agent metric without exposing a mount path', async () => {
  setLocale('en');
  const requests: { url: string; method: string; body?: string }[] = [];
  vi.stubGlobal('fetch', vi.fn(mockFetch(requests)));
  render(
    <MemoryRouter>
      <CapacityOverview />
    </MemoryRouter>,
  );
  await screen.findByText('No capacity sources selected.');
  fireEvent.click(screen.getByRole('button', { name: 'Add metric' }));
  fireEvent.click(screen.getByRole('combobox', { name: 'Source' }));
  fireEvent.click(await screen.findByRole('option', { name: 'Agent A' }));
  fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Server memory' } });
  fireEvent.click(screen.getByRole('button', { name: 'Add metric' }));
  await waitFor(() => expect(requests.some((request) => isCreateRequest(request))).toBe(true));
  await waitFor(() => expect(screen.queryByLabelText('Display name')).toBeNull());
  expect(requests.some((request) => request.url.endsWith('/rule'))).toBe(true);
  const posted = requests.find((request) => isCreateRequest(request))!;
  expect(JSON.parse(posted.body!)).toMatchObject({
    sourceKind: 'agent',
    sourceId: 'a'.repeat(32),
    resourceKey: 'host',
    resourceName: 'Server memory',
    metric: 'memory',
    intervalMs: 60_000,
  });
});

const seriesItem = {
  id: 'b9ef4ae8-d100-4ed8-9632-3da68ca8cc17',
  sourceKind: 'agent',
  sourceId: 'a'.repeat(32),
  resourceKey: 'root',
  resourceName: 'Disk',
  metric: 'disk',
  intervalMs: 60_000,
  unit: 'bytes',
  freshness: 'fresh',
  lastAttemptAt: null,
  severity: 'normal',
  last: null,
  policy: null,
  ruleEnabled: false,
  maintenanceServiceId: null,
  maintenanceStatus: 'unconfigured',
};

async function openRule(configureStatus: number) {
  setLocale('en');
  const requests: { url: string; method: string; body?: string }[] = [];
  const base = mockFetch(requests);
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (url === '/api/capacity/series' && !init?.method)
        return Promise.resolve(new Response(JSON.stringify({ series: [seriesItem] })));
      if (url.endsWith('/rule')) {
        requests.push({ url, method: 'PUT' });
        return Promise.resolve(
          new Response(JSON.stringify({ revision: 1 }), { status: configureStatus }),
        );
      }
      return base(url, init);
    }),
  );
  render(
    <MemoryRouter>
      <CapacityDetail id={seriesItem.id} />
    </MemoryRouter>,
  );
  await screen.findByRole('form', { name: 'Alert rule' });
  return requests;
}

const setLimit = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const saveRule = () => fireEvent.click(screen.getByRole('button', { name: 'Save alert rule' }));

it('points at the limits that break a relation and holds the save', async () => {
  const requests = await openRule(200);
  setLimit('Recover attention at or below %', '80');
  setLimit('Leave critical at or below %', '90');
  expect(screen.getByText('Attention recovery must be lower than attention.')).toBeTruthy();
  expect(
    screen.getByText('Leaving critical must be at or above attention and lower than critical.'),
  ).toBeTruthy();
  expect(screen.getByLabelText('Leave critical at or below %').getAttribute('aria-invalid')).toBe(
    'true',
  );
  saveRule();
  expect(requests.some((request) => request.url.endsWith('/rule'))).toBe(false);
});

it('fills the rule from a preset', async () => {
  await openRule(200);
  fireEvent.click(screen.getByRole('button', { name: 'Relaxed' }));
  expect((screen.getByLabelText('Critical at %') as HTMLInputElement).value).toBe('95');
  saveRule();
  expect(await screen.findByText('Rule saved.')).toBeTruthy();
});

it('reports a failed rule save inside the rule form and clears it on the next edit', async () => {
  await openRule(500);
  saveRule();
  expect(await screen.findByText('Could not save the alert rule. Try again.')).toBeTruthy();
  setLimit('Critical at %', '95');
  expect(screen.queryByText('Could not save the alert rule. Try again.')).toBeNull();
});
