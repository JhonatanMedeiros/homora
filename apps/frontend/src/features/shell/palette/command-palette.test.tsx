// @vitest-environment happy-dom
import type { Service } from '@homora/shared';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { setLocale } from '@/i18n/index';
import { CommandPalette } from './command-palette';
import type { View } from '@/hooks/use-view-preferences';

beforeAll(() => {
  // cmdk measures and scrolls items; happy-dom has neither.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView ??= () => {};
});
beforeEach(() => setLocale('pt-BR'));
afterEach(() => {
  cleanup();
  setLocale('en');
  localStorage.clear();
  vi.restoreAllMocks();
});

const svc = (id: number, name: string, category: string): Service =>
  ({ id, name, category, url: `http://${name.toLowerCase()}.lan/`, description: '' }) as Service;

const services = [svc(1, 'Wiki', 'Casa'), svc(2, 'Proxmox', 'Infra'), svc(3, 'Grafana', 'Infra')];

function setup(extra: Partial<React.ComponentProps<typeof CommandPalette>> = {}) {
  const props = {
    open: true,
    onOpenChange: vi.fn<(open: boolean) => void>(),
    services,
    statuses: {
      1: { status: 'available' as const, lastAttempt: null },
      2: { status: 'unavailable' as const, lastAttempt: null },
    },
    blockedIds: new Set<number>(),
    onShowMap: vi.fn<() => void>(),
    onAddService: vi.fn<() => void>(),
    onToggleTheme: vi.fn<() => void>(),
    onNavigate: vi.fn<(path: string) => void>(),
    onGoToCard: vi.fn<(service: Service) => void>(),
    onPin: vi.fn<(id: number, pinned: boolean) => Promise<boolean>>().mockResolvedValue(true),
    onOpenHelp: vi.fn<() => void>(),
    onLogout: vi.fn<() => void>(),
    pages: [],
    onSelectPage: vi.fn<(id: number) => void>(),
    view: 'list' as const,
    onViewChange: vi.fn<(view: View) => void>(),
    showDescriptions: true,
    onShowDescriptionsChange: vi.fn<(show: boolean) => void>(),
    ...extra,
  };
  render(<CommandPalette {...props} />);
  return props;
}

const type = (value: string) =>
  fireEvent.change(screen.getByPlaceholderText('Buscar serviços ou executar um comando'), {
    target: { value },
  });

it('status:down lists only the unavailable services and hides commands', () => {
  setup();
  type('status:down');
  expect(screen.getByText('Proxmox')).toBeTruthy();
  expect(screen.queryByText('Wiki')).toBeNull();
  expect(screen.queryByText('Grafana')).toBeNull();
  expect(screen.queryByText('Alternar tema')).toBeNull();
});

it('filters by group and by the host in the text part', () => {
  setup();
  type('grupo:Infra graf');
  expect(screen.getByText('Grafana')).toBeTruthy();
  expect(screen.queryByText('Proxmox')).toBeNull();
  type('proxmox.lan');
  expect(screen.getByText('Proxmox')).toBeTruthy();
});

it('navigates to a section and closes without writing anything', () => {
  const props = setup();
  fireEvent.click(screen.getByText('Importar / Exportar'));
  expect(props.onNavigate).toHaveBeenCalledWith('/manage/settings/backup');
  expect(props.onOpenChange).toHaveBeenCalledWith(false);
  fireEvent.click(screen.getByText('Agentes'));
  expect(props.onNavigate).toHaveBeenCalledWith('/manage/agents');
});

it('opens the service in a new tab and remembers it once, newest first', () => {
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  setup();
  fireEvent.click(screen.getByText('Wiki'));
  expect(open).toHaveBeenCalledWith('http://wiki.lan/', '_blank', 'noopener,noreferrer');
  fireEvent.click(screen.getByText('Proxmox'));
  fireEvent.click(screen.getAllByText('Wiki')[0]);
  expect(JSON.parse(localStorage.getItem('homora-recent-services') ?? '[]')).toEqual([1, 2]);
});

it('shows recents on top while the search is empty and hides them while typing', () => {
  localStorage.setItem('homora-recent-services', '[3,99]');
  setup();
  const recent = screen.getByText('Recentes').closest('[cmdk-group]') as HTMLElement;
  expect(within(recent).getByText('Grafana')).toBeTruthy();
  expect(within(recent).queryByText('99')).toBeNull();
  type('graf');
  expect(screen.queryByText('Recentes')).toBeNull();
});

it('goes to the card from the row button without opening the service', () => {
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  const props = setup();
  fireEvent.click(screen.getByRole('button', { name: 'Ir para o card de Wiki' }));
  expect(props.onGoToCard).toHaveBeenCalledWith(services[0]);
  expect(open).not.toHaveBeenCalled();
});

it('goes to the card with Shift+Enter on the highlighted service', () => {
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  const props = setup();
  type('wiki');
  fireEvent.keyDown(screen.getByPlaceholderText('Buscar serviços ou executar um comando'), {
    key: 'Enter',
    shiftKey: true,
  });
  expect(props.onGoToCard).toHaveBeenCalledWith(services[0]);
  expect(open).not.toHaveBeenCalled();
});

it('sorts with unavailable services first', () => {
  setup();
  fireEvent.keyDown(screen.getByRole('button', { name: 'Ordenar por: Relevância' }), {
    key: 'Enter',
  });
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'Status' }));
  const names = screen
    .getAllByRole('option', { hidden: true })
    .map((option) => option.textContent ?? '')
    // oxlint-disable-next-line unicorn/prefer-array-find -- the assertion needs every matching name
    .filter((text) => /Wiki|Proxmox|Grafana/.test(text));
  expect(names[0]).toContain('Proxmox');
});

const searchBox = () => screen.getByPlaceholderText('Buscar serviços ou executar um comando');
const webSearchOn = () => {
  localStorage.setItem('homora-web-search', 'on');
};

it('has no web search item by default, whatever is typed', () => {
  setup();
  type('something else');
  expect(screen.queryByText(/Buscar na web/)).toBeNull();
});

it('offers web search only when enabled and free text is typed', () => {
  webSearchOn();
  setup();
  expect(screen.queryByText(/Buscar na web/)).toBeNull();
  type('status:down group:Infra');
  expect(screen.queryByText(/Buscar na web/)).toBeNull();
  type('quantum cats');
  expect(screen.getByText('Buscar no DuckDuckGo por “quantum cats”')).toBeTruthy();
});

it('opens the engine in a new tab with noopener,noreferrer and sends only the typed text', () => {
  webSearchOn();
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  const props = setup();
  type('status:down Proxmox lxc');
  fireEvent.click(screen.getByText('Buscar no DuckDuckGo por “Proxmox lxc”'));
  expect(open).toHaveBeenCalledExactlyOnceWith(
    'https://duckduckgo.com/?q=Proxmox%20lxc',
    '_blank',
    'noopener,noreferrer',
  );
  const sent = decodeURIComponent(String(open.mock.calls[0][0]));
  for (const leaked of ['status', 'down', 'wiki', 'Infra', 'Casa', 'lan', 'localhost'])
    expect(sent.toLowerCase()).not.toContain(leaked.toLowerCase());
  expect(props.onOpenChange).toHaveBeenCalledWith(false);
});

it('never searches while typing', () => {
  webSearchOn();
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  const fetchSpy = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', fetchSpy);
  setup();
  type('typing');
  expect(searchBox()).toBeTruthy();
  expect(open).not.toHaveBeenCalled();
  expect(fetchSpy).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

it('uses a valid custom URL and refuses an invalid one at use time', () => {
  webSearchOn();
  localStorage.setItem('homora-web-search-engine', 'custom');
  localStorage.setItem('homora-web-search-url', 'javascript:alert(%s)');
  setup();
  type('hello');
  expect(screen.queryByText(/Buscar na web/)).toBeNull();
  cleanup();
  localStorage.setItem('homora-web-search-url', 'https://search.example/?q=%s');
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  setup();
  type('hello');
  fireEvent.click(screen.getByText('Buscar no URL personalizada por “hello”'));
  expect(open.mock.calls[0][0]).toBe('https://search.example/?q=hello');
});

it('shows the g hints on the navigation rows only when shortcuts are on', () => {
  setup({ shortcutsEnabled: true });
  const row = screen.getByText('Integrações').closest('[cmdk-item]') as HTMLElement;
  expect(within(row).getByText('g')).toBeTruthy();
  expect(within(row).getByText('i')).toBeTruthy();
  cleanup();
  setup();
  const plain = screen.getByText('Integrações').closest('[cmdk-item]') as HTMLElement;
  expect(within(plain).queryByText('g')).toBeNull();
});

const withLinks: Service[] = [
  {
    ...svc(1, 'Wiki', 'Casa'),
    links: [
      {
        id: 10,
        url: 'http://192.168.1.5:8080/',
        name: '',
        openTarget: null,
        type: { id: 1, name: 'LAN', color: 'green' },
      },
      { id: 11, url: 'https://wiki.lan/admin', name: 'Painel', openTarget: 'same-tab', type: null },
    ],
  },
  svc(2, 'Proxmox', 'Infra'),
];

it('lists the extra addresses under their service only while searching', () => {
  setup({ services: withLinks });
  expect(screen.queryByText('Wiki · LAN')).toBeNull();
  type('wiki');
  expect(screen.getByText('Wiki · LAN')).toBeTruthy();
  expect(screen.getByText('Wiki · Painel')).toBeTruthy();
  // Row order: the service, then its addresses.
  const rows = screen.getAllByRole('option').map((row) => row.textContent ?? '');
  const at = (text: string) => rows.findIndex((row) => row.includes(text));
  expect(at('Wiki · LAN')).toBe(at('wiki.lan') + 1);
  expect(screen.queryByText('Proxmox')).toBeNull();
});

it('finds an extra address by its type or host without the service name', () => {
  setup({ services: withLinks });
  type('192.168.1.5');
  expect(screen.getByText('Wiki · LAN')).toBeTruthy();
  expect(screen.queryByText('Proxmox')).toBeNull();
});

it('opens an extra address the way it is set to open and remembers the service', () => {
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  setup({ services: withLinks });
  type('wiki');
  fireEvent.click(screen.getByText('Wiki · LAN'));
  expect(open).toHaveBeenCalledWith('http://192.168.1.5:8080/', '_blank', 'noopener,noreferrer');
  expect(JSON.parse(localStorage.getItem('homora-recent-services') ?? '[]')).toEqual([1]);
});

it('navigates the same tab for an extra address that asks for it', () => {
  const assign = vi.fn<(url: string | URL) => void>();
  vi.stubGlobal('location', { href: window.location.href, assign });
  setup({ services: withLinks });
  type('wiki');
  fireEvent.click(screen.getByText('Wiki · Painel'));
  expect(assign).toHaveBeenCalledWith('https://wiki.lan/admin');
  vi.unstubAllGlobals();
});

it('sends a bang to its engine with only the text after it, and only when web search is on', () => {
  setup();
  type('!g quantum cats');
  expect(screen.queryByText(/Buscar no Google/)).toBeNull();
  cleanup();
  webSearchOn();
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  setup();
  type('!g quantum cats');
  fireEvent.click(screen.getByText('Buscar no Google por “quantum cats”'));
  expect(open).toHaveBeenCalledExactlyOnceWith(
    'https://www.google.com/search?q=quantum%20cats',
    '_blank',
    'noopener,noreferrer',
  );
});

it('keeps the normal web search for an unknown bang or a bang without text', () => {
  webSearchOn();
  setup();
  type('!zz hello');
  expect(screen.getByText('Buscar no DuckDuckGo por “!zz hello”')).toBeTruthy();
  type('!g');
  expect(screen.queryByText(/Buscar no Google/)).toBeNull();
});

it('offers AI destinations only when enabled and opens only the selected question', () => {
  setup();
  type('status:down backup & restore');
  expect(screen.queryByText(/Perguntar ao ChatGPT/)).toBeNull();
  cleanup();
  localStorage.setItem('homora-ai-search', 'on');
  localStorage.setItem('homora-ai-search-destination', 'claude');
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  setup();
  type('status:down backup & restore');
  expect(open).not.toHaveBeenCalled();
  const rows = screen.getAllByRole('option').map((item) => item.textContent ?? '');
  expect(rows.findIndex((row) => row.includes('Perguntar ao Claude'))).toBeLessThan(
    rows.findIndex((row) => row.includes('Perguntar ao ChatGPT')),
  );
  fireEvent.click(screen.getByText('Perguntar ao Claude: “backup & restore”'));
  expect(open).toHaveBeenCalledExactlyOnceWith(
    'https://claude.ai/new?q=backup%20%26%20restore',
    '_blank',
    'noopener,noreferrer',
  );
});

it('does not offer AI for a filter without free text', () => {
  localStorage.setItem('homora-ai-search', 'on');
  setup();
  type('status:down');
  expect(screen.queryByText(/Perguntar ao ChatGPT/)).toBeNull();
});

const stay = () => {};
function Harness({ onNavigate = stay }: { onNavigate?: (path: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Abrir busca
      </button>
      <main id="content" tabIndex={-1}>
        Conteúdo
      </main>
      <CommandPalette
        open={open}
        onOpenChange={setOpen}
        services={services}
        statuses={{}}
        blockedIds={new Set<number>()}
        onShowMap={() => {}}
        onAddService={() => {}}
        onToggleTheme={() => {}}
        onNavigate={onNavigate}
        onGoToCard={() => {}}
        onPin={() => Promise.resolve(true)}
        onOpenHelp={() => {}}
        onLogout={() => {}}
        pages={[]}
        onSelectPage={() => {}}
        view="list"
        onViewChange={() => {}}
        showDescriptions
        onShowDescriptionsChange={() => {}}
      />
    </>
  );
}

it('gives the keyboard back to the control that opened the palette when it is cancelled', async () => {
  render(<Harness />);
  const opener = screen.getByRole('button', { name: 'Abrir busca' });
  opener.focus();
  fireEvent.click(opener);
  const input = await screen.findByPlaceholderText('Buscar serviços ou executar um comando');
  fireEvent.keyDown(input, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(opener));
});

const frame = () =>
  new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve());
  });

it('returns focus to the opener after an action that stays on the page', async () => {
  render(<Harness />);
  const opener = screen.getByRole('button', { name: 'Abrir busca' });
  opener.focus();
  fireEvent.click(opener);
  const input = await screen.findByPlaceholderText('Buscar serviços ou executar um comando');
  fireEvent.click(await screen.findByText('Alternar tema'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await frame();
  expect(document.activeElement).toBe(opener);
  expect(input.isConnected).toBe(false);
});

it('moves focus to the content when a result navigates to another screen', async () => {
  const before = window.location.href;
  render(<Harness onNavigate={(path) => window.history.pushState({}, '', path)} />);
  const opener = screen.getByRole('button', { name: 'Abrir busca' });
  opener.focus();
  fireEvent.click(opener);
  fireEvent.click(await screen.findByText('Conta'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await waitFor(() => expect(document.activeElement).toBe(document.getElementById('content')));
  window.history.pushState({}, '', before);
});
