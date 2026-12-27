// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { Asset, DeletionImpact } from '@homora/contracts';
import { queryClient } from '@/lib/server-state';
import { setLocale } from '@/i18n/index';
import { InventoryScreen } from '../screen';

const disk = {
  uid: 'synthetic-disk-0001',
  kind: 'component',
  name: 'Spare disk',
  manufacturer: '',
  model: '',
  serial: '',
  assetTag: '',
  category: { uid: 'category-disk', key: 'disk', name: '' },
  lifecycle: 'active',
  archived: false,
  location: null,
  installedIn: null,
  rack: null,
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
  version: 3,
  createdAt: 0,
  updatedAt: 0,
  duplicates: [],
} satisfies Asset;

const impact = {
  name: 'Spare disk',
  fingerprint: 'f'.repeat(64),
  parts: [],
  history: 2,
  maintenance: 0,
  monitorLinks: 0,
  sources: 0,
  rack: null,
  addresses: [],
  diagrams: [],
  floor: null,
  energy: 0,
  topologyLinks: 0,
} satisfies DeletionImpact;

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

it('deletes only after showing what it affects, confirming that exact preview', async () => {
  setLocale('en');
  const sent: unknown[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      let body: unknown = { assets: [] };
      if (url.endsWith('/history')) body = { installations: [], maintenance: [] };
      else if (url.endsWith('/deletion')) body = impact;
      else if (url.endsWith('/delete')) {
        sent.push(JSON.parse(init?.body as string));
        body = { ok: true };
      } else if (url.includes(disk.uid)) body = disk;
      return { ok: true, status: 200, json: async () => body };
    }),
  );
  const navigate = vi.fn<() => void>();
  render(
    <MemoryRouter>
      <InventoryScreen view="asset" params={{ uid: disk.uid }} navigate={navigate} />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Delete permanently' }));
  const dialog = await screen.findByRole('dialog');
  expect(await within(dialog).findByText(/history entries.*: 2\./)).toBeTruthy();
  expect(sent).toEqual([]);
  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
  await waitFor(() => expect(navigate).toHaveBeenCalled());
  expect(sent).toEqual([{ fingerprint: impact.fingerprint }]);
});

it.each([
  ['Archive', 1],
  ['Retire', 0],
] as const)('%s says what happens to links and source readings', async (action, lines) => {
  setLocale('en');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      let body: unknown = { assets: [] };
      if (url.endsWith('/history')) body = { installations: [], maintenance: [] };
      else if (url.endsWith('/retirement'))
        body = {
          installedIn: null,
          rack: null,
          addresses: [],
          parts: [],
          topologyLinks: 2,
          sourceReadings: 3,
        };
      else if (url.includes(disk.uid)) body = disk;
      return { ok: true, status: 200, json: async () => body };
    }),
  );
  render(
    <MemoryRouter>
      <InventoryScreen view="asset" params={{ uid: disk.uid }} navigate={() => {}} />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole('button', { name: action }));
  const dialog = await screen.findByRole('dialog');
  await within(dialog).findByRole('list');
  expect(within(dialog).queryAllByText(/2 topology links are ended/u)).toHaveLength(lines);
  expect(within(dialog).queryAllByText(/3 source readings are unlinked/u)).toHaveLength(lines);
});
