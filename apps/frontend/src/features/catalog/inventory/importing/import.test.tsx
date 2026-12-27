// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { queryClient } from '@/lib/server-state';
import { setLocale } from '@/i18n/index';
import { buildRows, guessMapping, readTable } from './import-file';
import { InventoryScreen } from '../screen';

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

it('maps columns named as the interface names them', () => {
  setLocale('pt-BR');
  const table = readTable('Nome;Categoria;Ciclo de vida;Extra\r\nDisco;Disco;Planejado;x\r\n')!;
  const rows = buildRows(table, guessMapping(table.headers), [
    { uid: 'category-disk', name: 'Disco' },
  ]);
  expect(rows[0]).toMatchObject({
    name: 'Disco',
    category: 'category-disk',
    lifecycle: 'planned',
    serial: '',
  });
  expect(readTable('name,category\n')).toBeNull();
});

it('prints a code that holds only the address of the record', async () => {
  setLocale('en');
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        assets: [
          { uid: 'synthetic-nas', name: 'NAS', kind: 'equipment', installed: false, device: false },
        ],
      }),
    })),
  );
  const print = vi.fn<() => void>();
  vi.stubGlobal('print', print);
  render(
    <MemoryRouter initialEntries={['/inventory/labels?asset=synthetic-nas']}>
      <InventoryScreen view="labels" params={{}} navigate={vi.fn<() => void>()} />
    </MemoryRouter>,
  );
  expect(await screen.findByRole('img', { name: 'QR code for NAS' })).toBeTruthy();
  expect(screen.getByText(/\/inventory\/assets\/…$/u)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Print (1)' }));
  expect(print).toHaveBeenCalledOnce();
});
