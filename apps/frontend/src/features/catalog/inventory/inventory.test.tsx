// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { AssetSummary, InventoryOverview } from '@homora/contracts';
import { setLocale } from '@/i18n';
import { fieldsFrom, fieldsText } from './categories/category-fields';
import { InventoryScreen } from './screen';

const nas = {
  uid: 'synthetic-nas-0001',
  kind: 'equipment',
  name: 'Office NAS',
  manufacturer: 'Example',
  model: 'Box 4',
  serial: '',
  assetTag: '',
  category: { uid: 'category-nas', key: 'nas', name: '' },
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
} satisfies AssetSummary;

const none = { count: 0, items: [] };
const overview = {
  equipment: 1,
  components: 0,
  spares: 0,
  archived: 0,
  expiringWarranties: none,
  expiredWarranties: none,
  dueReviews: none,
  overdueReviews: none,
} satisfies InventoryOverview;

const category = {
  uid: 'category-nas',
  key: 'nas',
  name: '',
  kind: 'equipment',
  fields: [],
  assetCount: 1,
  version: 1,
};

function serve() {
  const calls: { url: string; method: string }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, method: init?.method ?? 'GET' });
      let body: unknown = { categories: [category] };
      if (url.startsWith('/api/inventory/overview')) body = overview;
      else if (url.startsWith('/api/inventory/assets')) {
        const items = url.includes('q=nothing') ? [] : [nas];
        body = { items, total: items.length, page: 1, pageSize: 25 };
      }
      return { ok: true, status: 200, json: async () => body };
    }),
  );
  return calls;
}

const open = (view: 'items' | 'new-asset', address = '/inventory') =>
  render(
    <MemoryRouter initialEntries={[address]}>
      <InventoryScreen view={view} params={{}} navigate={vi.fn<() => void>()} />
    </MemoryRouter>,
  );

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  setLocale('en');
});

it('lists records with a link to each and clears the filters in the address', async () => {
  setLocale('en');
  const calls = serve();
  open('items', '/inventory?q=nothing');
  expect(await screen.findByText('No item matches these filters.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  const link = await screen.findByRole('link', { name: 'Office NAS' });
  expect(link.getAttribute('href')).toBe('/inventory/assets/synthetic-nas-0001');
  expect(calls.some((call) => call.url.includes('q=nothing'))).toBe(true);
});

it('refuses an amount without a currency before sending anything', async () => {
  setLocale('pt-BR');
  const calls = serve();
  open('new-asset', '/inventory/assets/new');
  const form = await screen.findByRole('form', { name: 'Adicionar item' });
  fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Pi' } });
  fireEvent.change(screen.getByLabelText('Valor da compra'), { target: { value: '10.00' } });
  fireEvent.submit(form);
  expect(await screen.findByText('Escolha a moeda do valor.')).toBeTruthy();
  await waitFor(() => expect(calls.filter((call) => call.method !== 'GET')).toEqual([]));
});

it('keeps the identity of a category field while its name is unchanged', () => {
  setLocale('en');
  const before = [{ key: 'field-1', label: 'Capacity', unit: 'TB' }];
  expect(fieldsText(before)).toBe('Capacity (TB)');
  expect(fieldsFrom('Speed (rpm)\ncapacity (GB)', before)).toEqual([
    { key: 'field-2', label: 'Speed', unit: 'rpm' },
    { key: 'field-1', label: 'Capacity', unit: 'GB' },
  ]);
});

it('says an item behind an old label is gone instead of offering to retry', async () => {
  setLocale('en');
  vi.stubGlobal(
    'fetch',
    vi.fn<() => Promise<object>>(async () => ({
      ok: false,
      status: 404,
      json: async () => ({ code: 'inventory-not-found', error: 'Not found.' }),
    })),
  );
  render(
    <MemoryRouter>
      <InventoryScreen
        view="asset"
        params={{ uid: 'synthetic-gone' }}
        navigate={vi.fn<() => void>()}
      />
    </MemoryRouter>,
  );
  expect(await screen.findByText(/This item no longer exists/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
});
