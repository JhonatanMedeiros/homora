// @vitest-environment happy-dom
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { ToolEntry } from './registry';
import { ToolCatalog } from './catalog';
import { favoriteScope } from './favorites';

const tools = [
  {
    id: 'cidr',
    slug: 'cidr',
    category: 'network',
    titleKey: 'tools.category.network',
    descriptionKey: 'tools.description',
    keywordsKey: 'tools.category.network',
    load: async () => ({ default: () => null }),
  },
  {
    id: 'json',
    slug: 'json',
    category: 'text',
    titleKey: 'tools.category.text',
    descriptionKey: 'tools.localNotice',
    keywordsKey: 'tools.category.text',
    load: async () => ({ default: () => null }),
  },
] as const satisfies readonly ToolEntry[];

afterEach(() => {
  cleanup();
  localStorage.clear();
});

function renderCatalog(email: string | null = 'ada@example.com') {
  return render(
    <MemoryRouter>
      <ToolCatalog accountEmail={email} tools={tools} />
    </MemoryRouter>,
  );
}

it('filters the catalog, restores it and remembers a favorite for the account', () => {
  renderCatalog();
  expect(screen.getByRole('heading', { name: 'Ferramentas' })).toBeTruthy();
  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar ferramentas' }), {
    target: { value: 'texto' },
  });
  expect(screen.queryByRole('link', { name: /Rede/ })).toBeNull();
  expect(screen.getByRole('link', { name: /Texto e configuração/ })).toBeTruthy();
  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar ferramentas' }), {
    target: { value: 'nenhuma' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));
  expect(screen.getByRole('link', { name: /Rede/ })).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Adicionar Rede aos favoritos' }));
  expect(
    screen.getByRole('button', { name: 'Remover Rede dos favoritos' }).getAttribute('aria-pressed'),
  ).toBe('true');
  const stored = localStorage.getItem(
    `homora.toolbox.favorites.${favoriteScope('ada@example.com')}`,
  );
  expect(stored).toBe(JSON.stringify(['cidr']));
  expect(stored).not.toContain('ada@example.com');
});

it('keeps a favorite in memory when storage is blocked', () => {
  const storage = localStorage;
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    get() {
      throw new Error('blocked');
    },
  });
  renderCatalog();
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar Rede aos favoritos' }));
  expect(screen.getByRole('status').textContent).toContain('não os armazenou');
  Object.defineProperty(window, 'localStorage', { configurable: true, value: storage });
});
