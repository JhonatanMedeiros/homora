import { Toaster, toast } from 'sonner';
// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ConfigTransfer } from './config-transfer';
import type { Preview } from './transfer-model';
import { chooseSelectOption } from '@/test-select';

beforeEach(() => {
  render(<Toaster />);
});

afterEach(() => {
  toast.dismiss();
  cleanup();
  vi.unstubAllGlobals();
});

const preview: Preview = {
  version: 7,
  plan: {
    groups: [{ name: 'Casa', status: 'new' }],
    pages: [],
    widgets: [],
    services: [
      { group: 'Casa', name: 'Pi-hole', url: 'http://192.168.1.2/', status: 'new' },
      { group: 'Casa', name: 'Plex', url: 'http://localhost:32400/', status: 'duplicate' },
    ],
    issues: [{ path: 'groups[0].services[2]', code: 'invalid-url', severity: 'error' }],
    summary: {
      newGroups: 1,
      newPages: 0,
      newServices: 1,
      newWidgets: 0,
      duplicates: 1,
      errors: 1,
      warnings: 0,
    },
  },
};
/** Calls other than the page list that the import dialog loads on its own. */
const api = (mock: { mock: { calls: unknown[][] } }) =>
  mock.mock.calls.filter(
    ([url]) => url !== '/api/pages' && !String(url).startsWith('/api/config/export/size'),
  );
const file = (text: string, name = 'homora-config.yaml') => new File([text], name);
const choose = (input: HTMLElement, f: File) => fireEvent.change(input, { target: { files: [f] } });

it('measures the export once, in one format, and again only when an option changes it', async () => {
  const fetchMock = vi.fn<(url: string) => Promise<unknown>>(async (url: string) => ({
    ok: true,
    status: 200,
    json: async () =>
      url.startsWith('/api/config/export/size') ? { bytes: 10, reimportable: true } : [],
  }));
  vi.stubGlobal('fetch', fetchMock);
  render(<ConfigTransfer onImported={() => {}} />);
  const sizes = () =>
    fetchMock.mock.calls.filter(([url]) => String(url).startsWith('/api/config/export/size'));
  await waitFor(() => expect(sizes()).toHaveLength(1));
  fireEvent.click(screen.getByLabelText(/Incluir procedimentos/));
  await waitFor(() => expect(sizes()).toHaveLength(2));
  expect(
    sizes()
      .map(([url]) => String(url))
      .every((url) => url.includes('format=json')),
  ).toBe(true);
});

it('offers export downloads in YAML and JSON', () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, json: async () => [] })),
  );
  render(<ConfigTransfer onImported={() => {}} />);
  expect(screen.getByRole('link', { name: /Baixar YAML/ }).getAttribute('href')).toBe(
    '/api/config/export?format=yaml',
  );
  expect(screen.getByRole('link', { name: /Baixar JSON/ }).getAttribute('href')).toBe(
    '/api/config/export?format=json',
  );
});

it('shows preview, reports skipped items, and only saves on confirmation', async () => {
  const fetchMock = vi.fn<(url: string) => Promise<unknown>>(async (url: string) => ({
    ok: true,
    status: 200,
    json: async () =>
      url.endsWith('preview') ? preview : { created: 1, widgetsCreated: 0, plan: preview.plan },
  }));
  vi.stubGlobal('fetch', fetchMock);
  const onImported = vi.fn<() => void>();
  render(<ConfigTransfer onImported={onImported} />);
  choose(screen.getByLabelText('Arquivo de configuração'), file('version: 1'));
  expect(await screen.findByText(/1 grupo novo e 1 card novo/)).toBeTruthy();
  expect(screen.getByText('Pi-hole')).toBeTruthy();
  expect(screen.getByText('Já existe')).toBeTruthy();
  expect(screen.getByText(/URL deve ser http ou https/)).toBeTruthy();
  expect(api(fetchMock)).toHaveLength(1);

  fireEvent.click(screen.getByRole('button', { name: 'Importar (1)' }));
  await waitFor(() => expect(onImported).toHaveBeenCalled());
  const [, init] = api(fetchMock)[1] as unknown as [string, { body: string }];
  expect(JSON.parse(init.body)).toEqual({
    content: 'version: 1',
    source: 'homora',
    keepPrivate: false,
    expectedVersion: 7,
  });
  expect(await screen.findByText('Importação concluída: 1 card adicionado.')).toBeTruthy();
});

it('names the floor, the record left out and why the floor plan stayed behind', async () => {
  const report: Preview = {
    ...preview,
    plan: {
      ...preview.plan,
      issues: [{ path: 'inventory.house', code: 'inventory-house-invalid', severity: 'warning' }],
      inventory: {
        records: [],
        notices: [
          { code: 'house-point-skipped', name: 'Térreo', item: 'Ponto do teto' },
          { code: 'house-point-unknown', name: 'Térreo' },
          { code: 'house-floor-limit', name: 'Sótão' },
        ],
      },
    },
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, status: 200, json: async () => report })),
  );
  render(<ConfigTransfer onImported={() => {}} />);
  choose(screen.getByLabelText('Arquivo de configuração'), file('version: 17'));
  expect(
    await screen.findByText(/“Térreo” foi adicionado sem o ponto de acesso “Ponto do teto”/),
  ).toBeTruthy();
  expect(screen.getByText(/sem um ponto de acesso cujo registro não está/)).toBeTruthy();
  expect(screen.getByText(/“Sótão” não foi adicionado: .* mais de 8 andares/)).toBeTruthy();
  expect(screen.getByText(/A planta da casa desrespeita uma regra ou um limite/)).toBeTruthy();
});

it('sends keepPrivate only when user checks the option', async () => {
  const fetchMock = vi.fn<(url: string) => Promise<unknown>>(async (url: string) => ({
    ok: true,
    status: 200,
    json: async () =>
      url.endsWith('preview') ? preview : { created: 1, widgetsCreated: 0, plan: preview.plan },
  }));
  vi.stubGlobal('fetch', fetchMock);
  render(<ConfigTransfer onImported={() => {}} />);
  choose(screen.getByLabelText('Arquivo de configuração'), file('x'));
  fireEvent.click(await screen.findByRole('checkbox', { name: /Manter as permissões/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Importar (1)' }));
  await waitFor(() => expect(api(fetchMock)).toHaveLength(2));
  const [, init] = api(fetchMock)[1] as unknown as [string, { body: string }];
  expect(JSON.parse(init.body).keepPrivate).toBe(true);
});

it('prompts for new review when configuration has changed', async () => {
  const fetchMock = vi.fn<(url: string) => Promise<unknown>>(async (url: string) =>
    url.endsWith('preview')
      ? { ok: true, status: 200, json: async () => preview }
      : { ok: false, status: 409, json: async () => ({ error: 'x' }) },
  );
  vi.stubGlobal('fetch', fetchMock);
  render(<ConfigTransfer onImported={() => {}} />);
  choose(screen.getByLabelText('Arquivo de configuração'), file('x'));
  fireEvent.click(await screen.findByRole('button', { name: 'Importar (1)' }));
  expect(await screen.findByText('A configuração mudou. Revise a prévia novamente.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Importar/ })).toBeNull();
});

it('rejects large files without calling server and discards preview', async () => {
  const fetchMock = vi.fn<() => Promise<unknown>>(async () => ({ ok: true, json: async () => [] }));
  vi.stubGlobal('fetch', fetchMock);
  render(<ConfigTransfer onImported={() => {}} />);
  const big = file('x');
  Object.defineProperty(big, 'size', { value: 1_000_001 });
  choose(screen.getByLabelText('Arquivo de configuração'), big);
  expect(await screen.findByText(/O arquivo é grande demais para importar/)).toBeTruthy();
  expect(api(fetchMock)).toHaveLength(0);
});

it('does not offer import when there is nothing new', async () => {
  const empty: Preview = {
    version: 1,
    plan: {
      groups: [],
      pages: [],
      widgets: [],
      services: [],
      issues: [],
      summary: {
        newGroups: 0,
        newPages: 0,
        newServices: 0,
        newWidgets: 0,
        duplicates: 0,
        errors: 0,
        warnings: 0,
      },
    },
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, status: 200, json: async () => empty })),
  );
  render(<ConfigTransfer onImported={() => {}} />);
  choose(screen.getByLabelText('Arquivo de configuração'), file('x'));
  const button = await screen.findByRole('button', { name: 'Nada novo para importar.' });
  expect((button as HTMLButtonElement).disabled).toBe(true);
});

it('sends selected source, regenerates preview on format switch, and hides private network option', async () => {
  const fetchMock = vi.fn<(url: string) => Promise<unknown>>(async (url: string) => ({
    ok: true,
    status: 200,
    json: async () =>
      url.endsWith('preview') ? preview : { created: 1, widgetsCreated: 0, plan: preview.plan },
  }));
  vi.stubGlobal('fetch', fetchMock);
  render(<ConfigTransfer onImported={() => {}} />);
  choose(screen.getByLabelText('Arquivo de configuração'), file('- Casa: []'));
  await screen.findByRole('checkbox', { name: /Manter as permissões/ });
  await chooseSelectOption('Formato do arquivo', /Homepage/);
  await waitFor(() => expect(api(fetchMock)).toHaveLength(2));
  const [, previewInit] = api(fetchMock)[1] as unknown as [string, { body: string }];
  expect(JSON.parse(previewInit.body)).toEqual({ content: '- Casa: []', source: 'homepage' });
  expect(screen.queryByRole('checkbox', { name: /Manter as permissões/ })).toBeNull();
  expect(screen.getByText(/Monitoramento, widgets, vínculos com Docker/)).toBeTruthy();
  fireEvent.click(await screen.findByRole('button', { name: 'Importar (1)' }));
  await waitFor(() => expect(api(fetchMock)).toHaveLength(3));
  const [, applyInit] = api(fetchMock)[2] as unknown as [string, { body: string }];
  expect(JSON.parse(applyInit.body)).toMatchObject({ source: 'homepage', keepPrivate: false });
});

it('says a broken file cannot be imported instead of previewing zero cards', async () => {
  const broken: Preview = {
    version: 1,
    plan: {
      groups: [],
      pages: [],
      widgets: [],
      services: [],
      issues: [{ code: 'invalid-syntax', severity: 'error', path: '' }],
      summary: {
        newGroups: 0,
        newPages: 0,
        newServices: 0,
        newWidgets: 0,
        duplicates: 0,
        errors: 1,
        warnings: 0,
      },
    },
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, status: 200, json: async () => broken })),
  );
  render(<ConfigTransfer onImported={() => {}} />);
  choose(screen.getByLabelText('Arquivo de configuração'), file('{'));
  expect(await screen.findByText('Este arquivo não pode ser importado')).toBeTruthy();
  expect(screen.getByRole('alert').textContent).toContain('YAML');
});

const yamlHref = () => screen.getAllByRole('link', { name: /YAML/u })[0]!.getAttribute('href');

it('asks for runbooks only when chosen', () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('[]')));
  render(<ConfigTransfer onImported={() => {}} />);
  expect(yamlHref()).toBe('/api/config/export?format=yaml');
  fireEvent.click(screen.getAllByRole('checkbox')[0]!);
  expect(yamlHref()).toBe('/api/config/export?format=yaml&runbooks=true');
});

const stubTransfer = () => {
  const fetchMock = vi.fn<(url: string) => Promise<unknown>>(async (url: string) => ({
    ok: true,
    status: 200,
    json: async () =>
      url.endsWith('preview') ? preview : { created: 1, widgetsCreated: 0, plan: preview.plan },
  }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

async function applyBodyAfterSecondFile(
  swap: () => void,
  fetchMock: ReturnType<typeof stubTransfer>,
) {
  choose(screen.getByLabelText('Arquivo de configuração'), file('a: 1', 'a.yaml'));
  fireEvent.click(await screen.findByRole('checkbox', { name: /Manter as permissões/ }));
  swap();
  choose(screen.getByLabelText('Arquivo de configuração'), file('b: 2', 'b.yaml'));
  const checkbox = await screen.findByRole('checkbox', { name: /Manter as permissões/ });
  await waitFor(() => expect(screen.getByText('b.yaml')).toBeTruthy());
  expect((checkbox as HTMLInputElement).getAttribute('aria-checked') ?? '').not.toBe('true');
  fireEvent.click(await screen.findByRole('button', { name: 'Importar (1)' }));
  await waitFor(() => expect(api(fetchMock).at(-1)?.[0]).toMatch(/apply$/u));
  const [, init] = api(fetchMock).at(-1) as unknown as [string, { body: string }];
  return JSON.parse(init.body) as { content: string; keepPrivate: boolean };
}

it('does not carry the private network permission from file A to file B after removing A', async () => {
  const fetchMock = stubTransfer();
  render(<ConfigTransfer onImported={() => {}} />);
  const body = await applyBodyAfterSecondFile(
    () => fireEvent.click(screen.getByRole('button', { name: /Remover a\.yaml/ })),
    fetchMock,
  );
  expect(body).toMatchObject({ content: 'b: 2', keepPrivate: false });
});

it('does not carry the private network permission from file A to file B when replacing A', async () => {
  const fetchMock = stubTransfer();
  render(<ConfigTransfer onImported={() => {}} />);
  const body = await applyBodyAfterSecondFile(() => {}, fetchMock);
  expect(body).toMatchObject({ content: 'b: 2', keepPrivate: false });
});

it('ignores a late preview of a file that was replaced', async () => {
  let releaseA: (() => void) | undefined;
  const applyBodies: unknown[] = [];
  const late = { ...preview, version: 1 };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: { body?: string }) => {
      if (url === '/api/pages') return { ok: true, status: 200, json: async () => [] };
      const content = JSON.parse(init?.body ?? '{}').content;
      if (url.endsWith('apply')) {
        applyBodies.push(JSON.parse(init?.body ?? '{}'));
        return { ok: true, status: 200, json: async () => ({ created: 1, plan: preview.plan }) };
      }
      if (content === 'a: 1')
        await new Promise<void>((resolve) => {
          releaseA = resolve;
        });
      return { ok: true, status: 200, json: async () => (content === 'a: 1' ? late : preview) };
    }),
  );
  render(<ConfigTransfer onImported={() => {}} />);
  choose(screen.getByLabelText('Arquivo de configuração'), file('a: 1', 'a.yaml'));
  await waitFor(() => expect(releaseA).toBeDefined());
  choose(screen.getByLabelText('Arquivo de configuração'), file('b: 2', 'b.yaml'));
  await screen.findByRole('button', { name: 'Importar (1)' });
  releaseA?.();
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 20);
  });
  expect(screen.getByText('b.yaml')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Importar (1)' }));
  await waitFor(() => expect(applyBodies).toHaveLength(1));
  expect(applyBodies[0]).toMatchObject({ content: 'b: 2', expectedVersion: 7 });
});

it('reads the preview again for the page chosen as destination, so omissions show before applying', async () => {
  const fetchMock = vi.fn<(url: string) => Promise<unknown>>(async (url: string) => ({
    ok: true,
    status: 200,
    json: async () =>
      url === '/api/pages'
        ? [
            { id: 1, name: 'Home', position: 0, groups: 0, widgets: 0 },
            { id: 5, name: 'Lab', position: 1, groups: 0, widgets: 0 },
          ]
        : preview,
  }));
  vi.stubGlobal('fetch', fetchMock);
  render(<ConfigTransfer onImported={() => {}} />);
  choose(screen.getByLabelText('Arquivo de configuração'), file('x'));
  await screen.findByRole('button', { name: 'Importar (1)' });
  await waitFor(() => expect(screen.getAllByRole('combobox')).toHaveLength(2));
  const picker = screen.getAllByRole('combobox')[1]!;
  await chooseSelectOption(picker.getAttribute('aria-label')!, /Lab/);
  await waitFor(() => expect(api(fetchMock)).toHaveLength(2));
  const [, init] = api(fetchMock)[1] as unknown as [string, { body: string }];
  expect(JSON.parse(init.body)).toMatchObject({ content: 'x', pageId: 5 });
});

it('previews a second file for the file itself, not for the page chosen for the first', async () => {
  const fetchMock = vi.fn<(url: string) => Promise<unknown>>(async (url: string) => ({
    ok: true,
    status: 200,
    json: async () =>
      url === '/api/pages'
        ? [
            { id: 1, name: 'Home', position: 0, groups: 0, widgets: 0 },
            { id: 5, name: 'Lab', position: 1, groups: 0, widgets: 0 },
          ]
        : preview,
  }));
  vi.stubGlobal('fetch', fetchMock);
  render(<ConfigTransfer onImported={() => {}} />);
  choose(screen.getByLabelText('Arquivo de configuração'), file('x'));
  await screen.findByRole('button', { name: 'Importar (1)' });
  await waitFor(() => expect(screen.getAllByRole('combobox')).toHaveLength(2));
  await chooseSelectOption(screen.getAllByRole('combobox')[1]!.getAttribute('aria-label')!, /Lab/);
  await waitFor(() => expect(api(fetchMock)).toHaveLength(2));
  choose(screen.getByLabelText('Arquivo de configuração'), file('y', 'y.yaml'));
  await waitFor(() => expect(api(fetchMock)).toHaveLength(3));
  const [, init] = api(fetchMock)[2] as unknown as [string, { body: string }];
  expect(JSON.parse(init.body)).toMatchObject({ content: 'y' });
  expect(JSON.parse(init.body)).not.toHaveProperty('pageId');
});

it.each([
  ['an empty page', { newPages: 1 }, 'Importar'],
  ['a capacity setting', { newCapacity: 1 }, 'Importar (1)'],
  ['an empty group', { newGroups: 1 }, 'Importar'],
])('offers import for a file that only brings %s', async (_name, change, label) => {
  const only: Preview = {
    version: 1,
    plan: {
      groups: [],
      pages: [],
      widgets: [],
      services: [],
      issues: [],
      summary: {
        newGroups: 0,
        newPages: 0,
        newServices: 0,
        newWidgets: 0,
        duplicates: 0,
        errors: 0,
        warnings: 0,
        ...change,
      },
    },
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, status: 200, json: async () => only })),
  );
  render(<ConfigTransfer onImported={() => {}} />);
  choose(screen.getByLabelText('Arquivo de configuração'), file('x'));
  const button = await screen.findByRole('button', { name: label });
  expect((button as HTMLButtonElement).disabled).toBe(false);
});

it('refuses a file under 1 MB whose request would be too large, without calling the server', async () => {
  const fetchMock = vi.fn<() => Promise<unknown>>(async () => ({ ok: true, json: async () => [] }));
  vi.stubGlobal('fetch', fetchMock);
  render(<ConfigTransfer onImported={() => {}} />);
  choose(screen.getByLabelText('Arquivo de configuração'), file('\u0001'.repeat(900_000)));
  expect(await screen.findByText(/O arquivo é grande demais para importar/)).toBeTruthy();
  expect(api(fetchMock)).toHaveLength(0);
});

const steps = () =>
  [...document.querySelectorAll('[data-homora="import-stepper"] li')].map((item) => ({
    done: item.className.includes('border-success'),
    active: item.getAttribute('aria-current') === 'step',
  }));

it('marks the last step done only after a confirmed write', async () => {
  const fetchMock = vi.fn<(url: string) => Promise<unknown>>(async (url: string) => ({
    ok: true,
    status: 200,
    json: async () =>
      url.endsWith('preview') ? preview : { created: 1, widgetsCreated: 0, plan: preview.plan },
  }));
  vi.stubGlobal('fetch', fetchMock);
  render(<ConfigTransfer onImported={() => {}} />);
  expect(steps()).toEqual([
    { done: false, active: true },
    { done: false, active: false },
    { done: false, active: false },
  ]);
  choose(screen.getByLabelText('Arquivo de configuração'), file('x'));
  fireEvent.click(await screen.findByRole('button', { name: 'Importar (1)' }));
  await screen.findByText('Importação concluída: 1 card adicionado.');
  expect(steps().every((step) => step.done)).toBe(true);
});

it('does not complete any step for a file rejected locally or an apply that failed', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      url.endsWith('apply')
        ? { ok: false, status: 500, json: async () => ({ error: 'x' }) }
        : { ok: true, status: 200, json: async () => (url === '/api/pages' ? [] : preview) },
    ),
  );
  render(<ConfigTransfer onImported={() => {}} />);
  const big = file('x');
  Object.defineProperty(big, 'size', { value: 1_000_001 });
  choose(screen.getByLabelText('Arquivo de configuração'), big);
  await screen.findByText(/grande demais para importar/);
  expect(steps().some((step) => step.done)).toBe(false);
  choose(screen.getByLabelText('Arquivo de configuração'), file('x'));
  fireEvent.click(await screen.findByRole('button', { name: 'Importar (1)' }));
  await waitFor(() =>
    expect(fetch).toHaveBeenCalledWith('/api/config/import/apply', expect.anything()),
  );
  await waitFor(() => expect(screen.getAllByRole('status').length).toBeGreaterThan(0));
  expect(steps()[1]).toEqual({ done: false, active: true });
  expect(steps()[2]).toEqual({ done: false, active: false });
});
