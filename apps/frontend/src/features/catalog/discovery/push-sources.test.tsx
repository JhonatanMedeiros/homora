// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { PushSources } from './push-sources';
import { setLocale } from '@/i18n';
import { importPlan } from '@/test-api-responses';

/** Container state is off on this host and for every source. */
const noContainerState = { local: { configured: false, enabled: false }, sources: [] };

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it('creates a source, shows its token once and imports only reviewed suggestions', async () => {
  setLocale('pt-BR');
  const calls: { url: string; body?: string }[] = [];
  let created = false;
  const source = {
    id: 'a'.repeat(32),
    name: 'LXC',
    revoked: 0,
    receivedAt: Date.now(),
    stale: false,
  };
  const preview = {
    source: { id: source.id, name: source.name, receivedAt: source.receivedAt, version: 2 },
    scanned: 1,
    version: 7,
    entries: [{ id: 'a'.repeat(12), container: 'app', group: 'Home', url: 'https://app.example' }],
    plan: importPlan({
      services: [{ name: 'App', group: 'Home', url: 'https://app.example', status: 'new' }],
      summary: { newServices: 1 },
    }),
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, body: init?.body as string | undefined });
      let body: unknown = noContainerState;
      if (url === '/api/discovery/sources' && init?.method === 'POST') {
        created = true;
        body = { id: source.id, token: 'synthetic-token' };
      } else if (url === '/api/discovery/sources') body = { sources: created ? [source] : [] };
      else if (url.endsWith('/suggestions')) body = preview;
      else if (url.endsWith('/import'))
        body = JSON.parse(init?.body as string).preview
          ? {
              version: 7,
              fingerprint: 'e'.repeat(64),
              plan: preview.plan,
              results: [{ id: 'a'.repeat(12), container: 'app', status: 'created' }],
            }
          : {
              created: 1,
              plan: preview.plan,
              results: [{ id: 'a'.repeat(12), container: 'app', status: 'created' }],
            };
      return { ok: true, status: 200, json: async () => body };
    }),
  );
  const onImported = vi.fn<() => void>();
  render(<PushSources onImported={onImported} />);
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar fonte remota' }));
  fireEvent.change(await screen.findByLabelText('Nome da fonte'), { target: { value: 'LXC' } });
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar fonte' }));
  expect(await screen.findByText('synthetic-token')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Já salvei o token' }));
  expect(screen.queryByText('synthetic-token')).toBeNull();
  fireEvent.click(await screen.findByRole('button', { name: 'Revisar sugestões' }));
  fireEvent.click(await screen.findByRole('checkbox', { name: /App · Home/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Revisar e adicionar (1)' }));
  const confirm = await screen.findByRole('button', { name: 'Adicionar 1 cards' });
  await waitFor(() => expect(confirm.hasAttribute('disabled')).toBe(false));
  fireEvent.click(confirm);
  await waitFor(() => expect(onImported).toHaveBeenCalled());
  const imports = calls
    .filter((call) => call.url.endsWith('/import'))
    .map((call) => JSON.parse(call.body ?? '{}'));
  // The server requires the configuration version even to evaluate a selection.
  expect(imports.find((body) => body.preview)).toEqual({
    ids: ['a'.repeat(12)],
    overrides: {},
    preview: true,
    inventoryVersion: 2,
    expectedVersion: 7,
  });
  const request = imports.find((body) => !body.preview);
  expect(request).toEqual({
    ids: ['a'.repeat(12)],
    overrides: {},
    inventoryVersion: 2,
    expectedVersion: 7,
    fingerprint: 'e'.repeat(64),
  });
});

/** The source list, the container state, or a rotated token. */
function sourcesAnswer(sources: unknown[], url: string, init?: RequestInit) {
  if (url.endsWith('/rotate') && init?.method === 'POST') return { token: 'new-synthetic-token' };
  return url === '/api/discovery/state' ? noContainerState : { sources };
}

const openMenu = (row: HTMLElement) =>
  fireEvent.keyDown(within(row).getByRole('button', { name: /^Ações de/ }), { key: 'Enter' });

it('requires an explicit dialog before rotating and cannot rotate a revoked source', async () => {
  setLocale('pt-BR');
  const sources = [
    { id: 'a'.repeat(32), name: 'Ativa', revoked: 0, receivedAt: null, stale: false },
    { id: 'b'.repeat(32), name: 'Fonte antiga', revoked: 1, receivedAt: null, stale: false },
  ];
  const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<unknown>>(
    async (url: string, init?: RequestInit) => ({
      ok: true,
      status: 200,
      json: async () => sourcesAnswer(sources, url, init),
    }),
  );
  vi.stubGlobal('fetch', fetchMock);
  render(<PushSources onImported={() => {}} />);
  await screen.findByText('Ativa');
  const active = screen.getByText('Ativa').closest('li');
  const revoked = screen.getByText('Fonte antiga').closest('li');
  if (!active || !revoked) throw new Error('missing source');

  openMenu(revoked);
  expect(
    (await screen.findByRole('menuitem', { name: 'Gerar novo token' })).getAttribute(
      'aria-disabled',
    ),
  ).toBe('true');
  fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });

  openMenu(active);
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Gerar novo token' }));
  expect(await screen.findByRole('alertdialog')).toBeTruthy();
  expect(fetchMock.mock.calls.some(([url]) => url.endsWith('/rotate'))).toBe(false);
  fireEvent.click(
    within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancelar' }),
  );
  expect(fetchMock.mock.calls.some(([url]) => url.endsWith('/rotate'))).toBe(false);
  openMenu(active);
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Gerar novo token' }));
  fireEvent.click(
    within(await screen.findByRole('alertdialog')).getByRole('button', {
      name: 'Confirmar novo token',
    }),
  );
  expect(await screen.findByText('new-synthetic-token')).toBeTruthy();
});

it('turns container state on for one remote source and shows that nothing arrived yet', async () => {
  setLocale('en');
  const id = 'b'.repeat(32);
  let shared = false;
  const request = vi.fn<(url: string, init?: RequestInit) => Promise<unknown>>(
    async (url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') shared = true;
      const body =
        url === '/api/discovery/state'
          ? { ...noContainerState, sources: shared ? [{ id, receivedAt: null }] : [] }
          : { sources: [{ id, name: 'NAS', revoked: 0, receivedAt: null, stale: false }] };
      return { ok: true, status: init?.method === 'PUT' ? 204 : 200, json: async () => body };
    },
  );
  vi.stubGlobal('fetch', request);
  render(<PushSources onImported={vi.fn<() => void>()} />);
  fireEvent.keyDown(await screen.findByRole('button', { name: /NAS/ }), { key: 'Enter' });
  fireEvent.click(await screen.findByRole('menuitem', { name: 'Turn on container state' }));
  expect(await screen.findByText('Container state on, nothing received yet')).toBeTruthy();
  expect(request).toHaveBeenCalledWith(
    `/api/discovery/sources/${id}/state`,
    expect.objectContaining({ method: 'PUT', body: '{"enabled":true}' }),
  );
});

const branchId = 'b'.repeat(32);
const reportedCheck = (key: string, name: string, extra: object) => ({
  key,
  name,
  type: 'http',
  interval: 60,
  reported: true,
  monitorId: null,
  lastResult: null,
  ...extra,
});

const branch = {
  id: branchId,
  name: 'Branch office',
  revoked: 0,
  receivedAt: Date.now(),
  stale: false,
  checksReceivedAt: Date.now(),
  agentMonitors: 0,
  checksSilent: false,
};

const checksBody = (accepted: boolean) => ({
  receivedAt: Date.now(),
  checks: [
    reportedCheck('nas-web', 'NAS web', {
      monitorId: accepted ? 5 : null,
      lastResult: {
        status: 'unavailable',
        reason: 'no-response',
        latencyMs: null,
        httpStatus: null,
        receivedAt: Date.now(),
        stale: false,
      },
    }),
    reportedCheck('old', 'Old printer', { type: 'ping', reported: false }),
  ],
});

/** A source with two reported checks; accepting `nas-web` makes it a monitor. */
function stubAgentChecks() {
  const calls: string[] = [];
  let accepted = false;
  const answer = (url: string, method: string): { status: number; body: unknown } => {
    if (url === '/api/discovery/sources') return { status: 200, body: { sources: [branch] } };
    if (url === '/api/discovery/state') return { status: 200, body: noContainerState };
    if (method === 'GET') return { status: 200, body: checksBody(accepted) };
    accepted = true;
    return { status: 201, body: { monitorId: 5 } };
  };
  vi.stubGlobal(
    'fetch',
    vi.fn<(url: string, init?: RequestInit) => Promise<Response>>((url, init) => {
      const method = init?.method ?? 'GET';
      calls.push(`${method} ${url}`);
      const { status, body } = answer(url, method);
      return Promise.resolve(new Response(JSON.stringify(body), { status }));
    }),
  );
  return calls;
}

it('lists the checks an agent reports and adds one as a monitor', async () => {
  setLocale('en');
  const calls = stubAgentChecks();
  render(<PushSources onImported={vi.fn<() => void>()} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Checks reported by Branch office' }));
  const dialog = await screen.findByRole('dialog');
  expect(await within(dialog).findByText('NAS web')).toBeTruthy();
  expect(within(dialog).getByText('No longer reported by the agent')).toBeTruthy();
  const dropped = within(dialog).getByRole('button', { name: 'Add Old printer as a monitor' });
  expect(dropped.hasAttribute('disabled')).toBe(true);
  fireEvent.click(within(dialog).getByRole('button', { name: 'Add NAS web as a monitor' }));
  expect(await within(dialog).findByText('Monitor')).toBeTruthy();
  expect(calls).toContain(`POST /api/discovery/sources/${branchId}/checks/nas-web/accept`);
});
