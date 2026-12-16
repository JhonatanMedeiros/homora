// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SilenceHistory } from './silence-history';
import { setLocale } from '@/i18n/index';
import { queryClient } from '@/lib/server-state';

const referenceLists = new Map<string, unknown>([
  [
    '/api/services',
    [
      {
        id: 1,
        name: 'Synthetic storage',
        url: 'https://example.test',
        category: 'Lab',
        description: '',
      },
    ],
  ],
  [
    '/api/probes',
    [
      {
        id: 2,
        name: 'Synthetic probe',
        address: 'https://example.test',
        checkType: 'http',
        checkInterval: null,
        expectedStatus: null,
        checkMatch: null,
        allowPrivate: false,
        isPublic: false,
        connectivityReference: false,
        agent: null,
      },
    ],
  ],
  ['/api/groups', [{ id: 3, name: 'Synthetic group', position: 0 }]],
]);
function makeSilenceServer() {
  let current: Record<string, unknown> | null = null;
  const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<unknown>>((url, init) => {
    let result: unknown = referenceLists.get(url);
    if (url === '/api/alerts/silences' && init?.method === 'POST') {
      const body = JSON.parse(String(init.body));
      current = {
        id: 1,
        selector: body.selector,
        reason: body.reason,
        startsAt: Date.now(),
        endsAt: Date.now() + body.durationMs,
        author: 'user:synthetic',
        cancelledAt: null,
        cancelledBy: null,
      };
      result = current;
    } else if (url === '/api/alerts/silences/1/cancel') {
      current = { ...current, cancelledAt: Date.now(), cancelledBy: 'user:synthetic' };
      result = { ok: true };
    } else if (url === '/api/alerts/silences/history?limit=20')
      result = { items: current ? [current] : [], nextBefore: null };
    return Promise.resolve({ ok: true, json: () => Promise.resolve(result) });
  });
  return fetchMock;
}

const isCreate = ([url, init]: [string, RequestInit?]) =>
  url === '/api/alerts/silences' && init?.method === 'POST';

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

it('confirms a scoped, timed silence and cancellation without changing monitoring', async () => {
  setLocale('en');
  const fetchMock = makeSilenceServer();
  vi.stubGlobal('fetch', fetchMock);
  render(<SilenceHistory />);
  expect(await screen.findByText('No silences yet.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'New silence' }));
  fireEvent.click(await screen.findByRole('checkbox', { name: 'Synthetic probe' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Synthetic group' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Service unavailable' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Critical' }));
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Investigating' } });
  fireEvent.change(screen.getByLabelText('Duration in minutes'), { target: { value: '90' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create silence' }));
  const confirm = await screen.findByRole('alertdialog');
  expect(within(confirm).getByText(/Synthetic probe/u)).toBeTruthy();
  expect(within(confirm).getByText(/90 minutes/u)).toBeTruthy();
  expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(0);
  fireEvent.click(within(confirm).getByRole('button', { name: 'Create silence' }));
  expect(await screen.findByText('Investigating')).toBeTruthy();
  const creation = fetchMock.mock.calls.find(isCreate);
  expect(JSON.parse(String(creation?.[1]?.body))).toEqual({
    selector: { monitorIds: [2], groupIds: [3], eventTypes: ['down'], severities: ['critical'] },
    reason: 'Investigating',
    durationMs: 5_400_000,
  });
  fireEvent.click(screen.getByRole('button', { name: 'Cancel silence' }));
  const cancellation = await screen.findByRole('alertdialog');
  fireEvent.click(within(cancellation).getByRole('button', { name: 'Cancel silence' }));
  await waitFor(() => expect(screen.getByText('Cancelled')).toBeTruthy());
  expect(screen.getByText(/Cancelled by user:synthetic/u)).toBeTruthy();
  expect(fetchMock.mock.calls.filter(([url]) => url.includes('/maintenance'))).toHaveLength(0);
});

it('warns explicitly when a new silence matches every alert', async () => {
  setLocale('en');
  const fetchMock = makeSilenceServer();
  vi.stubGlobal('fetch', fetchMock);
  render(<SilenceHistory />);
  fireEvent.click(screen.getByRole('button', { name: 'New silence' }));
  fireEvent.change(await screen.findByLabelText('Reason'), {
    target: { value: 'Temporary investigation' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Create silence' }));
  const dialog = await screen.findByRole('alertdialog');
  expect(
    within(dialog).getByText('No filters are selected: this silence matches every alert.'),
  ).toBeTruthy();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  expect(fetchMock.mock.calls.filter(isCreate)).toHaveLength(0);
});
