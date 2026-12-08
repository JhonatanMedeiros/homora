// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PageWidgets } from './page-widgets';
import { setLocale } from '@/i18n';

beforeEach(() => setLocale('pt-BR'));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('shows a clock without querying a connection and opens a prefilled creation form', async () => {
  const fetcher = vi.fn<(url: string) => Promise<unknown>>(
    async (url: string) =>
      new Response(
        JSON.stringify(
          url === '/api/page-widgets'
            ? [
                {
                  id: 1,
                  pageId: 1,
                  type: 'clock',
                  name: 'Office',
                  config: { hourFormat: '24h', timeZone: 'UTC', seconds: false, date: true },
                  connectionId: null,
                  position: 0,
                  version: 1,
                  size: 'normal',
                },
              ]
            : [],
        ),
      ),
  );
  vi.stubGlobal('fetch', fetcher);
  render(
    <PageWidgets
      pageId={1}
      pages={[{ id: 1, name: 'Home', position: 0, groups: 0, widgets: 0 }]}
    />,
  );
  await screen.findByText('Office');
  expect(document.querySelector('time')).toBeTruthy();
  expect(fetcher.mock.calls.some(([url]) => url.includes('/data'))).toBe(false);
  expect(screen.queryByText('Widgets da página')).toBeNull();
  expect(screen.queryByRole('button', { name: /^(Editar|Remover)/ })).toBeNull();
});

it('adds a widget from the gallery, with a prefilled form', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('[]')),
  );
  render(
    <PageWidgets
      pageId={1}
      pages={[{ id: 1, name: 'Home', position: 0, groups: 0, widgets: 0 }]}
    />,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Adicionar widget' }));
  fireEvent.click(await screen.findByRole('button', { name: /Relógio/ }));
  expect(await screen.findByText('Será adicionado em Home.')).toBeTruthy();
  expect(screen.getByLabelText('Prévia')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Nome e página (opcional)' }));
  expect(await screen.findByLabelText('Nome (opcional)')).toBeTruthy();
});

const clock = (id: number, name: string) => ({
  id,
  pageId: 1,
  type: 'clock',
  name,
  config: { hourFormat: '24h', timeZone: 'UTC', seconds: false, date: true },
  connectionId: null,
  position: id,
  version: 1,
  size: 'normal',
});

it('reorders a widget from its card menu', async () => {
  const fetcher = vi.fn<(url: string) => Promise<unknown>>(
    async (url: string) =>
      new Response(
        JSON.stringify(url === '/api/page-widgets' ? [clock(1, 'A'), clock(2, 'B')] : []),
      ),
  );
  vi.stubGlobal('fetch', fetcher);
  render(
    <PageWidgets
      pageId={1}
      pages={[{ id: 1, name: 'Home', position: 0, groups: 0, widgets: 0 }]}
    />,
  );
  fireEvent.pointerDown(await screen.findByRole('button', { name: 'Ações: A' }), {
    button: 0,
    ctrlKey: false,
  });
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Mover para depois' }));
  await waitFor(() =>
    expect(fetcher).toHaveBeenCalledWith(
      '/api/page-widgets/order',
      expect.objectContaining({ method: 'PUT', body: JSON.stringify({ pageId: 1, ids: [2, 1] }) }),
    ),
  );
});

it('isolates a failed connection from a clock on the same page', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url === '/api/page-widgets')
        return new Response(
          JSON.stringify([
            {
              id: 1,
              pageId: 1,
              type: 'clock',
              name: 'Clock',
              config: { hourFormat: 'auto', timeZone: '', seconds: false, date: true },
              connectionId: null,
              position: 0,
              version: 1,
              size: 'normal',
            },
            {
              id: 2,
              pageId: 1,
              type: 'proxmox',
              name: 'Lab',
              config: {},
              connectionId: 2,
              position: 1,
              version: 1,
              size: 'normal',
            },
          ]),
        );
      if (url === '/api/connections') return new Response('[]');
      return new Response('{}', { status: 503 });
    }),
  );
  render(
    <PageWidgets
      pageId={1}
      pages={[{ id: 1, name: 'Home', position: 0, groups: 0, widgets: 0 }]}
    />,
  );
  await waitFor(() => expect(screen.getByText('Clock')).toBeTruthy());
  // The Proxmox widget points at a connection that is not listed, so it says what is missing.
  await waitFor(() => expect(screen.getByText(/Precisa de uma conexão/)).toBeTruthy());
  expect(document.querySelector('time')).toBeTruthy();
});

it('removes a widget after confirmation without sending an empty JSON body', async () => {
  const widget = {
    id: 1,
    pageId: 1,
    type: 'clock',
    name: 'Office',
    config: { hourFormat: '24h', timeZone: 'UTC', seconds: false, date: true },
    connectionId: null,
    position: 0,
    version: 1,
    size: 'normal',
  };
  let removed = false;
  const fetcher = vi.fn<(url: string, init?: RequestInit) => Promise<unknown>>(
    async (url: string, init?: RequestInit) => {
      if (init?.method === 'DELETE') {
        removed = true;
        return new Response(null, { status: 204 });
      }
      return new Response(JSON.stringify(url === '/api/page-widgets' && !removed ? [widget] : []));
    },
  );
  vi.stubGlobal('fetch', fetcher);
  render(
    <PageWidgets
      pageId={1}
      pages={[{ id: 1, name: 'Home', position: 0, groups: 0, widgets: 0 }]}
    />,
  );
  fireEvent.pointerDown(await screen.findByRole('button', { name: 'Ações: Office' }), {
    button: 0,
    ctrlKey: false,
  });
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Remover' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Remover' }));
  await waitFor(() => expect(screen.queryByText('Office')).toBeNull());
  expect(fetcher).toHaveBeenCalledWith('/api/page-widgets/1', { method: 'DELETE' });
});

it('adds another widget from the tile after the cards', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async (url: string) =>
        new Response(
          JSON.stringify(
            url === '/api/page-widgets'
              ? [
                  {
                    id: 1,
                    pageId: 1,
                    type: 'clock',
                    name: 'Office',
                    config: { hourFormat: '24h', timeZone: 'UTC', seconds: false, date: true },
                    connectionId: null,
                    position: 0,
                    version: 1,
                    size: 'normal',
                  },
                ]
              : [],
          ),
        ),
    ),
  );
  render(
    <PageWidgets
      pageId={1}
      pages={[{ id: 1, name: 'Home', position: 0, groups: 0, widgets: 0 }]}
    />,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Adicionar widget' }));
  expect(await screen.findByRole('button', { name: /Relógio/ })).toBeTruthy();
});

it('reorders by dragging a card past another one', async () => {
  const fetcher = vi.fn<(url: string) => Promise<unknown>>(
    async (url: string) =>
      new Response(
        JSON.stringify(url === '/api/page-widgets' ? [clock(1, 'A'), clock(2, 'B')] : []),
      ),
  );
  vi.stubGlobal('fetch', fetcher);
  render(
    <PageWidgets
      pageId={1}
      pages={[{ id: 1, name: 'Home', position: 0, groups: 0, widgets: 0 }]}
    />,
  );
  const [first, second] = (await screen.findAllByRole('listitem')) as [HTMLElement, HTMLElement];
  const dataTransfer = { setData: vi.fn<() => void>(), effectAllowed: '', dropEffect: '' };
  fireEvent.dragStart(second, { dataTransfer });
  fireEvent.dragOver(first, { dataTransfer });
  fireEvent.drop(first, { dataTransfer });
  await waitFor(() =>
    expect(fetcher).toHaveBeenCalledWith(
      '/api/page-widgets/order',
      expect.objectContaining({ body: JSON.stringify({ pageId: 1, ids: [2, 1] }) }),
    ),
  );
});

it('creates and edits a countdown with localized fields', async () => {
  const config = {
    eventName: '<Event>',
    localDateTime: '2099-01-01T12:00',
    timeZone: 'UTC',
    pastBehavior: 'keep',
  };
  const widget = {
    id: 10,
    pageId: 1,
    type: 'countdown',
    name: '',
    config,
    connectionId: null,
    position: 0,
    version: 1,
    size: 'normal',
  };
  const fetcher = vi.fn<(url: string) => Promise<unknown>>(
    async (url: string) =>
      new Response(JSON.stringify(url === '/api/page-widgets' ? [widget] : [])),
  );
  vi.stubGlobal('fetch', fetcher);
  render(
    <PageWidgets
      pageId={1}
      pages={[{ id: 1, name: 'Home', position: 0, groups: 0, widgets: 0 }]}
    />,
  );
  expect(await screen.findByText('<Event>')).toBeTruthy();
  expect(screen.getByRole('timer').getAttribute('aria-live')).toBe('off');
  fireEvent.pointerDown(screen.getByRole('button', { name: 'Ações: Contagem regressiva' }), {
    button: 0,
    ctrlKey: false,
  });
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Editar' }));
  expect(((await screen.findByLabelText('Nome do evento')) as HTMLInputElement).value).toBe(
    '<Event>',
  );
  expect(screen.getByLabelText('Após o evento').textContent).toContain('Manter visível');
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar widget' }));
  fireEvent.click(await screen.findByRole('button', { name: /Contagem regressiva/ }));
  const date = await screen.findByLabelText('Data e hora do evento');
  fireEvent.click(date);
  expect(screen.getByLabelText('Hora').hasAttribute('disabled')).toBe(true);
  // The calendar is downloaded the first time the picker opens.
  const day = await waitFor(() => {
    const button = document.querySelector<HTMLButtonElement>('button[data-day]:not([disabled])');
    expect(button).toBeTruthy();
    return button!;
  });
  fireEvent.click(day);
  expect(screen.getByLabelText('Hora').hasAttribute('disabled')).toBe(false);
  expect(screen.getByLabelText('Minuto').hasAttribute('disabled')).toBe(false);
  expect(date.textContent).toContain('00:00');
  fireEvent.click(screen.getByRole('button', { name: 'Concluído' }));
  expect(screen.queryByLabelText('Hora')).toBeNull();
});

const item = (id: number, pastBehavior: string) => ({
  id,
  pageId: 1,
  type: 'countdown',
  name: '',
  config: {
    eventName: `Event ${id}`,
    localDateTime: '2000-01-01T12:00',
    timeZone: 'UTC',
    pastBehavior,
  },
  connectionId: null,
  position: id,
  version: 1,
  size: 'normal',
});

it('shows or hides past countdowns in English', async () => {
  setLocale('en');
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async (url: string) =>
        new Response(
          JSON.stringify(url === '/api/page-widgets' ? [item(1, 'keep'), item(2, 'hide')] : []),
        ),
    ),
  );
  render(
    <PageWidgets
      pageId={1}
      pages={[{ id: 1, name: 'Home', position: 0, groups: 0, widgets: 0 }]}
    />,
  );
  expect(await screen.findByText('Event 1')).toBeTruthy();
  expect(screen.getByRole('timer').textContent).toContain('ago');
  expect(screen.queryByText('Event 2')).toBeNull();
});

it('adds a local note with Markdown text', async () => {
  const fetcher = vi.fn<() => Promise<unknown>>(async () => new Response('[]'));
  vi.stubGlobal('fetch', fetcher);
  render(
    <PageWidgets
      pageId={1}
      pages={[{ id: 1, name: 'Home', position: 0, groups: 0, widgets: 0 }]}
    />,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Adicionar widget' }));
  fireEvent.click(await screen.findByRole('button', { name: /Uma nota curta/ }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Nota' }), { target: { value: '**Olá**' } });
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar widget' }));
  await waitFor(() =>
    expect(fetcher).toHaveBeenCalledWith(
      '/api/page-widgets',
      expect.objectContaining({ method: 'POST', body: expect.stringContaining('**Olá**') }),
    ),
  );
});

it('edits an existing note and preserves its text in the request', async () => {
  const note = {
    id: 7,
    pageId: 1,
    type: 'note',
    name: 'Lab',
    config: { text: 'Original' },
    connectionId: null,
    position: 0,
    version: 1,
    size: 'normal',
  };
  const fetcher = vi.fn<(url: string) => Promise<unknown>>(
    async (url: string) => new Response(JSON.stringify(url === '/api/page-widgets' ? [note] : [])),
  );
  vi.stubGlobal('fetch', fetcher);
  render(
    <PageWidgets
      pageId={1}
      pages={[{ id: 1, name: 'Home', position: 0, groups: 0, widgets: 0 }]}
    />,
  );
  fireEvent.pointerDown(await screen.findByRole('button', { name: 'Ações: Lab' }), {
    button: 0,
    ctrlKey: false,
  });
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Editar' }));
  const input = screen.getByRole('textbox', { name: 'Nota' }) as HTMLTextAreaElement;
  expect(input.value).toBe('Original');
  fireEvent.change(input, { target: { value: 'Atualizada' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));
  await waitFor(() =>
    expect(fetcher).toHaveBeenCalledWith(
      '/api/page-widgets/7',
      expect.objectContaining({
        method: 'PUT',
        body: JSON.stringify({
          pageId: 1,
          type: 'note',
          name: 'Lab',
          connectionId: null,
          config: { text: 'Atualizada' },
          size: 'normal',
        }),
      }),
    ),
  );
});

it('isolates invalid note configuration', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async (url: string) =>
        new Response(
          JSON.stringify(
            url === '/api/page-widgets'
              ? [
                  {
                    id: 1,
                    pageId: 1,
                    type: 'note',
                    name: 'Invalid note',
                    config: { text: 123 },
                    connectionId: null,
                    position: 0,
                    version: 1,
                    size: 'normal',
                  },
                ]
              : [],
          ),
        ),
    ),
  );
  render(
    <PageWidgets
      pageId={1}
      pages={[{ id: 1, name: 'Home', position: 0, groups: 0, widgets: 0 }]}
    />,
  );
  expect(await screen.findByText('Invalid note')).toBeTruthy();
  expect(await screen.findByText(/dados inválidos/i)).toBeTruthy();
});

it('saves a clock without leaking note text into its configuration', async () => {
  const fetcher = vi.fn<() => Promise<unknown>>(async () => new Response('[]'));
  vi.stubGlobal('fetch', fetcher);
  render(
    <PageWidgets
      pageId={1}
      pages={[{ id: 1, name: 'Home', position: 0, groups: 0, widgets: 0 }]}
    />,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Adicionar widget' }));
  fireEvent.click(await screen.findByRole('button', { name: /Relógio/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar widget' }));
  await waitFor(() =>
    expect(fetcher).toHaveBeenCalledWith(
      '/api/page-widgets',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          pageId: 1,
          type: 'clock',
          name: '',
          config: { hourFormat: 'auto', timeZone: '', seconds: false, date: true },
          connectionId: null,
          size: 'normal',
        }),
      }),
    ),
  );
});
