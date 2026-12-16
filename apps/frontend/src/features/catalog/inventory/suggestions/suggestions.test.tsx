// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { SuggestionSource } from '@homora/contracts';
import { queryClient } from '@/lib/server-state';
import { setLocale } from '@/i18n/index';
import { InventoryScreen } from '../screen';

const source = {
  connectionId: 7,
  name: 'Lab cluster',
  provider: 'proxmox',
  state: 'ok',
  observedAt: 0,
  missing: [],
  suggestions: [
    {
      externalId: 'node:pve',
      label: 'pve',
      nature: 'node',
      state: 'online',
      status: 'new',
      asset: null,
      matches: [],
      ambiguous: false,
      fields: [{ field: 'name', current: null, proposed: 'pve' }],
      fingerprint: 'a'.repeat(64),
    },
  ],
} satisfies SuggestionSource;

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

it('writes nothing until a person confirms, and skipping writes nothing at all', async () => {
  setLocale('en');
  const writes: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method && init.method !== 'GET') writes.push(url);
      const body = url.endsWith('/suggestions') ? { sources: [source] } : { categories: [] };
      return { ok: true, status: 200, json: async () => body };
    }),
  );
  render(
    <MemoryRouter>
      <InventoryScreen view="suggestions" params={{}} navigate={vi.fn<() => void>()} />
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Add pve to the inventory' }));
  const dialog = await screen.findByRole('dialog');
  // The physical confirmation is required before the form can be sent.
  const submit = within(dialog).getByRole('button', { name: 'Add to inventory' });
  expect(submit.hasAttribute('disabled')).toBe(true);
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  fireEvent.click(screen.getByRole('button', { name: 'Skip pve' }));
  expect(screen.queryByText('pve')).toBeNull();
  expect(writes).toEqual([]);
});
