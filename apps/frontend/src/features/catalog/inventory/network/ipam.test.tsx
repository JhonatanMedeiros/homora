// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { SubnetDetail } from '@homora/contracts';
import { queryClient } from '@/lib/server-state';
import { setLocale } from '@/i18n/index';
import { InventoryScreen } from '../screen';

const detail = {
  network: { uid: 'synthetic-net-0001', name: 'Home' },
  subnet: {
    uid: 'synthetic-sub-0001',
    name: 'LAN',
    cidr: '192.0.2.0/24',
    gateway: null,
    vlanUid: null,
    note: '',
    recorded: 0,
    usable: '254',
    percent: 0,
    alsoIn: [],
    version: 1,
  },
  addresses: [],
  unrecorded: [{ from: '192.0.2.1', to: '192.0.2.254', size: '254' }],
} satisfies SubnetDetail;

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
  setLocale('en');
});

it('calls a gap unrecorded and never says it is free', async () => {
  setLocale('pt-BR');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => ({
      ok: true,
      status: 200,
      json: async () => (url.includes('/subnets/') ? detail : { networks: [], assets: [] }),
    })),
  );
  render(
    <MemoryRouter>
      <InventoryScreen
        view="subnet"
        params={{ uid: detail.subnet.uid }}
        navigate={vi.fn<() => void>()}
      />
    </MemoryRouter>,
  );
  expect(await screen.findByText('Faixas não registradas')).toBeTruthy();
  expect(screen.getByText(/Isso não significa que os endereços estejam livres/)).toBeTruthy();
  expect(screen.getByText('192.0.2.1 – 192.0.2.254 (254)')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Copiar 192.0.2.0/24' })).toBeTruthy();
});
