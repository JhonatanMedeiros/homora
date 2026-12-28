// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { PageWidgetDialog, type WidgetDraft } from './page-widget-dialog';
import { setLocale } from '@/i18n/index';

beforeEach(() => {
  setLocale('pt-BR');
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('[]')),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderDialog(draft: WidgetDraft) {
  return render(
    <PageWidgetDialog
      draft={draft}
      chosen={true}
      connections={[]}
      pages={[{ id: 1, name: 'Home', position: 0, groups: 0, widgets: 0 }]}
      busy={false}
      error=""
      onChange={vi.fn<(draft: WidgetDraft) => void>()}
      onChoose={vi.fn<(chosen: boolean) => void>()}
      onSubmit={vi.fn<() => void>()}
      onClose={vi.fn<() => void>()}
    />,
  );
}

it('renders a live generic preview for widgets without a custom Preview', async () => {
  renderDialog({
    id: null,
    pageId: 1,
    type: 'note',
    name: 'Minha nota',
    config: { text: 'Lembrar do backup' },
    connectionId: null,
    size: 'normal',
  });

  const preview = screen.getByLabelText('Prévia');
  expect(within(preview).getByText('Minha nota')).toBeTruthy();
  expect(await within(preview).findByText('Lembrar do backup')).toBeTruthy();
});

it('shows an incomplete hint in the preview until required options are valid', () => {
  const { rerender } = renderDialog({
    id: null,
    pageId: 1,
    type: 'countdown',
    name: 'Lançamento',
    config: { eventName: '', localDateTime: '', timeZone: '', pastBehavior: 'keep' },
    connectionId: null,
    size: 'normal',
  });

  const preview = screen.getByLabelText('Prévia');
  expect(
    within(preview).getByText('Preencha as opções obrigatórias para ver a prévia.'),
  ).toBeTruthy();

  rerender(
    <PageWidgetDialog
      draft={{
        id: null,
        pageId: 1,
        type: 'countdown',
        name: 'Lançamento',
        config: {
          eventName: 'Lançamento',
          localDateTime: '2030-01-01T12:00',
          timeZone: '',
          pastBehavior: 'keep',
        },
        connectionId: null,
        size: 'normal',
      }}
      chosen={true}
      connections={[]}
      pages={[{ id: 1, name: 'Home', position: 0, groups: 0, widgets: 0 }]}
      busy={false}
      error=""
      onChange={vi.fn<(draft: WidgetDraft) => void>()}
      onChoose={vi.fn<(chosen: boolean) => void>()}
      onSubmit={vi.fn<() => void>()}
      onClose={vi.fn<() => void>()}
    />,
  );

  expect(
    within(preview).queryByText('Preencha as opções obrigatórias para ver a prévia.'),
  ).toBeNull();
});

it('shows validation instead of a save error and retains real save errors for valid input', () => {
  const draft: WidgetDraft = {
    id: null,
    pageId: 1,
    type: 'quick-links',
    name: '',
    config: { title: '', links: [{ label: 'Example', url: 'javascript:alert(1)' }] },
    connectionId: null,
    size: 'normal',
  };
  const props = {
    chosen: true,
    connections: [],
    pages: [{ id: 1, name: 'Home', position: 0, groups: 0, widgets: 0 }],
    busy: false,
    error: 'Could not save widgets. Try again.',
    onChange: vi.fn<(draft: WidgetDraft) => void>(),
    onChoose: vi.fn<(chosen: boolean) => void>(),
    onSubmit: vi.fn<() => void>(),
    onClose: vi.fn<() => void>(),
  };
  const { rerender } = render(<PageWidgetDialog {...props} draft={draft} />);
  expect(
    screen.getByText('Informe um nome e uma URL HTTP ou HTTPS sem credenciais para cada link.'),
  ).toBeTruthy();
  expect(screen.queryByText(props.error)).toBeNull();
  expect(
    (screen.getByRole('button', { name: 'Adicionar widget' }) as HTMLButtonElement).disabled,
  ).toBe(true);
  rerender(
    <PageWidgetDialog
      {...props}
      draft={{
        ...draft,
        config: { title: '', links: [{ label: 'Example', url: 'https://example.test' }] },
      }}
    />,
  );
  expect(screen.getByText(props.error)).toBeTruthy();
});

it('previews a connection widget, which has no screen of its own, without what is hidden', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      url === '/api/connections/10/data'
        ? new Response(
            JSON.stringify({
              data: { up: 6, down: 7, pending: 0, maintenance: 0, unknown: 0 },
              checkedAt: '2026-11-10T12:00:00.000Z',
            }),
          )
        : new Response('[]'),
    ),
  );
  renderDialog({
    id: 1,
    pageId: 1,
    type: 'uptime-kuma',
    name: 'Sites',
    config: { hiddenFields: ['down'] },
    connectionId: 10,
    size: 'normal',
  });

  expect(await screen.findByText('6')).toBeTruthy();
  expect(screen.queryByText('7')).toBeNull();
});
