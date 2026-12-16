// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { Asset, RackDetail } from '@homora/contracts';
import { queryClient } from '@/lib/server-state';
import { setLocale } from '@/i18n/index';
import { InventoryScreen } from '../screen';

const rack = {
  uid: 'synthetic-rack-0001',
  name: 'Main',
  locationUid: null,
  location: [],
  heightU: 4,
  usedU: 2,
  largestFreeU: 1,
  version: 1,
  items: [
    {
      assetUid: 'synthetic-server-01',
      name: 'Server',
      manufacturer: '',
      model: '',
      lifecycle: 'active',
      version: 5,
      startU: 2,
      heightU: 2,
    },
  ],
  free: [
    { startU: 1, heightU: 1 },
    { startU: 4, heightU: 1 },
  ],
} satisfies RackDetail;

const server = {
  uid: 'synthetic-server-01',
  kind: 'equipment',
  name: 'Server',
  manufacturer: '',
  model: '',
  serial: '',
  assetTag: '',
  category: { uid: 'category-server', key: 'server', name: '' },
  lifecycle: 'active',
  archived: false,
  location: null,
  installedIn: null,
  rack: { uid: rack.uid, name: rack.name, startU: 2, heightU: 2 },
  warrantyUntil: null,
  warranty: 'unknown',
  nextReview: null,
  review: 'none',
  linkCount: 0,
  supplier: '',
  purchaseDate: null,
  amount: null,
  currency: null,
  notes: '',
  locationNote: '',
  specs: [],
  version: 5,
  createdAt: 0,
  updatedAt: 0,
  duplicates: [],
} satisfies Asset;

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

it('moves equipment one unit with the arrow keys and by drag and drop', async () => {
  setLocale('en');
  const sent: unknown[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      let body: unknown = { assets: [], racks: [] };
      if (url.endsWith('/placement')) {
        sent.push(JSON.parse(init?.body as string));
        body = server;
      } else if (url.includes(server.uid)) body = server;
      else if (url.endsWith(rack.uid)) body = rack;
      return { ok: true, status: 200, json: async () => body };
    }),
  );
  const { container } = render(
    <MemoryRouter>
      <InventoryScreen view="rack" params={{ uid: rack.uid }} navigate={vi.fn<() => void>()} />
    </MemoryRouter>,
  );
  const handle = await screen.findByRole('button', { name: /Move Server, now at U2–U3/ });
  expect(screen.getByText('50%')).toBeTruthy();
  expect(screen.getByText(/Free: U1, U4\. Largest contiguous space: 1 U\./)).toBeTruthy();
  fireEvent.keyDown(handle, { key: 'ArrowUp' });
  await waitFor(() => expect(sent).toHaveLength(1));
  expect(sent[0]).toEqual({ rackUid: rack.uid, startU: 3, heightU: 2, version: 5 });

  const data = { setData: vi.fn<() => void>() };
  await waitFor(() => expect(handle.hasAttribute('disabled')).toBe(false));
  fireEvent.dragStart(handle.closest('li')!, { dataTransfer: data });
  await waitFor(() => expect(handle.closest('li')!.className).toContain('pointer-events-none'));
  const topSlot = container.querySelector('[data-unit="4"]')!;
  fireEvent.dragOver(topSlot);
  expect(topSlot.className).toContain('border-primary');
  // Dropped on the top unit, a 2U item settles just below it rather than sticking out.
  fireEvent.drop(topSlot);
  await waitFor(() => expect(sent).toHaveLength(2));
  expect(sent[1]).toMatchObject({ startU: 3 });
});
