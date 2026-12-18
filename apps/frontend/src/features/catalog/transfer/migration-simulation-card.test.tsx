// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { queryClient } from '@/lib/server-state';
import { MigrationSimulationCard } from './migration-simulation-card';

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

const zero = { groups: 0, services: 0, pages: 0, widgets: 0, heartbeats: 0 };
const result = {
  destination: 'empty',
  counts: {
    source: { ...zero, services: 2 },
    destinationBefore: zero,
    destinationAfter: { ...zero, services: 2 },
  },
  totals: { preserved: 1, omitted: 0, pending: 1 },
  items: [
    { kind: 'card', name: 'Wiki', outcome: 'preserved', reason: 'new' },
    { kind: 'card', name: 'NAS', outcome: 'pending', reason: 'private-network' },
  ],
  itemsTruncated: false,
  collisions: [],
  pages: [],
  unlinked: [{ kind: 'widget-connection', name: 'Media', page: 'Home' }],
  notCarried: ['credentials', 'history'],
  issues: [],
  request: {
    bytes: 900,
    chars: 900,
    maxBytes: 1000000,
    maxChars: 1000000,
    fits: true,
    blocked: false,
  },
};

it('simulates into an empty destination and lists what waits for a choice and what is not carried', async () => {
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockImplementation(() => Promise.resolve(new Response(JSON.stringify(result))));
  vi.stubGlobal('fetch', fetchMock);
  render(<MigrationSimulationCard />);
  fireEvent.click(screen.getByRole('button', { name: /vazio|empty/i }));
  expect(await screen.findByText(/Media/)).toBeTruthy();
  expect(screen.getByText(/credenciais|credentials/i)).toBeTruthy();
  expect(screen.getByText(/NAS/)).toBeTruthy();
  const call = fetchMock.mock.calls[0]!;
  expect(String(call[0])).toContain('/api/config/migration/simulate');
  expect(String(call[1]?.body)).toContain('"destination":"empty"');
});

it('says so when the request could not be made', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn<typeof fetch>()
      .mockImplementation(() => Promise.resolve(new Response('{}', { status: 400 }))),
  );
  render(<MigrationSimulationCard />);
  fireEvent.click(screen.getByRole('button', { name: /vazio|empty/i }));
  expect(await screen.findByRole('alert')).toBeTruthy();
});
