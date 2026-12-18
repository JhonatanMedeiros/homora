// @vitest-environment happy-dom
import '@/test-app-chunks';
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { toast } from 'sonner';
import { App } from './App';
import { presentPage } from '@/lib/tv-route';
import { presetProfile } from '@/features/workspace/tv/profiles/presets';
import { saveStore, storeKey } from '@/features/workspace/tv/store';
import { exportProfiles } from '@/features/workspace/tv/transfer';
import { authStatus, service, serviceGroup } from '@/test-api-responses';

afterEach(() => {
  cleanup();
  toast.dismiss();
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function stubApi(authenticated = () => true, reads: Record<string, unknown> = {}) {
  vi.stubGlobal(
    'fetch',
    vi.fn<(url: string) => Promise<unknown>>(async (url: string) => {
      if (url === '/api/auth/status')
        return { ok: true, json: async () => authStatus({ authenticated: authenticated() }) };
      if (url === '/api/auth/sign-in/email') return { ok: true, json: async () => ({}) };
      const path = url.split('?')[0]!;
      if (path === '/api/account/identity')
        return { ok: true, json: async () => ({ installationId: 'here', accountId: 'me' }) };
      return { ok: true, json: async () => reads[path] ?? [] };
    }),
  );
}

const picker = () => screen.findByRole('heading', { name: 'Modo TV' });

it('asks to sign in on a direct visit, then opens the profile picker', async () => {
  let signedIn = false;
  stubApi(() => signedIn);
  window.history.replaceState(null, '', '/tv');
  render(<App />);
  await screen.findByRole('button', { name: 'Entrar' });
  expect(window.location.pathname + window.location.search).toBe('/login?returnTo=%2Ftv');
  signedIn = true;
  fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'a@homora.test' } });
  fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'password-123' } });
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
  expect(await picker()).toBeTruthy();
  expect(window.location.pathname).toBe('/tv');
});

it('presents without the dashboard navigation and hides idle controls', async () => {
  stubApi();
  window.history.replaceState(null, '', '/tv');
  render(<App />);
  await picker();
  vi.useFakeTimers();
  fireEvent.click(screen.getByRole('button', { name: /^Ambiente/ }));
  expect(screen.queryByRole('navigation')).toBeNull();
  const toolbar = screen.getByRole('toolbar', { name: 'Controles da apresentação' });
  const hidden = () => toolbar.className.includes('opacity-0');
  act(() => {
    vi.advanceTimersByTime(5000);
  });
  expect(hidden()).toBe(true);
  fireEvent.pointerMove(window);
  expect(hidden()).toBe(false);
});

it('leaves to the dashboard with Escape', async () => {
  stubApi();
  window.history.replaceState(null, '', '/tv');
  render(<App />);
  await picker();
  fireEvent.click(screen.getByRole('button', { name: /^Ambiente/ }));
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(window.location.pathname).toBe('/');
});

const services = ['Media', 'Backup', 'Router'].map((name, index) =>
  service({ id: index + 1, name }),
);
const installation: Record<string, unknown> = {
  '/api/services': services,
  '/api/groups': [serviceGroup({ id: 10, name: 'Apps', pageId: 1 })],
  '/api/pages': [{ id: 1, name: 'Casa', position: 0, groups: 1, widgets: 0 }],
  '/api/service-status': {},
  '/api/alerts/incidents': { items: [], nextBefore: null },
  '/api/maintenance': { windows: [] },
};

async function present(preset: RegExp) {
  stubApi(undefined, installation);
  window.history.replaceState(null, '', '/tv');
  render(<App />);
  await picker();
  fireEvent.click(screen.getByRole('button', { name: preset }));
}

const title = (name: string) => screen.findByRole('heading', { level: 1, name });

it('rotates with the arrows and jumps by number', async () => {
  await present(/^Personalizado/);
  await title('Visão geral');
  fireEvent.keyDown(window, { key: 'ArrowRight' });
  await title('Serviços');
  expect(screen.getByText('Media')).toBeTruthy();
  fireEvent.keyDown(window, { key: '1' });
  expect(await title('Visão geral')).toBeTruthy();
});

it('edits the playlist while presenting, without a reload', async () => {
  await present(/^Personalizado/);
  await title('Visão geral');
  fireEvent.keyDown(window, { key: 's' });
  fireEvent.click(await screen.findByRole('button', { name: 'Remover Visão geral' }));
  fireEvent.click(screen.getByRole('button', { name: 'Concluir' }));
  expect(await title('Serviços')).toBeTruthy();
});

it('explains why nothing can be shown instead of looping', async () => {
  await present(/^Personalizado/);
  await title('Visão geral');
  fireEvent.keyDown(window, { key: 's' });
  for (const name of ['Visão geral', 'Serviços'])
    fireEvent.click(await screen.findByRole('switch', { name: `Mostrar ${name}` }));
  fireEvent.click(screen.getByRole('button', { name: 'Concluir' }));
  expect(await screen.findByText('A sequência não tem nenhuma tela ativada.')).toBeTruthy();
});

it('presents a page asked for without the picker, in Shared, and only once', async () => {
  presentPage(1);
  stubApi(undefined, installation);
  window.history.replaceState(null, '', '/tv');
  render(<App />);
  await title('Casa');
  expect(screen.getByText('Use apenas em dispositivos confiáveis')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Entendi' }));
  expect(screen.getByText('Media')).toBeTruthy();
  expect(document.body.textContent).not.toContain('service.example');
  cleanup();
  render(<App />);
  expect(await picker()).toBeTruthy();
});

it('keeps the changes of a saved profile across a reload, and never starts it alone', async () => {
  await present(/^Personalizado/);
  await title('Visão geral');
  fireEvent.keyDown(window, { key: 's' });
  fireEvent.click(await screen.findByRole('button', { name: 'Salvar como perfil' }));
  fireEvent.click(screen.getByRole('button', { name: 'Remover Visão geral' }));
  cleanup();
  render(<App />);
  expect(await picker()).toBeTruthy();
  fireEvent.click(await screen.findByRole('button', { name: 'Iniciar Personalizado' }));
  expect(await title('Serviços')).toBeTruthy();
});

it('previews an imported file and writes it only on confirmation', async () => {
  stubApi(undefined, installation);
  window.history.replaceState(null, '', '/tv');
  render(<App />);
  await picker();
  fireEvent.click(await screen.findByRole('button', { name: 'Importar' }));
  const text = exportProfiles([presetProfile('custom', 'Recepção')], 'elsewhere');
  const field = screen.getByLabelText('Arquivo de perfis (JSON)');
  await waitFor(() => expect((field as HTMLInputElement).disabled).toBe(false));
  fireEvent.change(field, { target: { files: [new File([text], 'profiles.json')] } });
  await screen.findByText('Recepção');
  expect(screen.queryByRole('button', { name: 'Iniciar Recepção' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Importar' }));
  expect(await screen.findByRole('button', { name: 'Iniciar Recepção' })).toBeTruthy();
});

it('announces a new failure in a banner without stopping, then confirms recovery', async () => {
  const down: Record<string, unknown> = { ...installation };
  stubApi(undefined, down);
  window.history.replaceState(null, '', '/tv');
  render(<App />);
  await picker();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  fireEvent.click(screen.getByRole('button', { name: /^Personalizado/ }));
  await title('Visão geral');
  down['/api/alerts/incidents'] = {
    items: [
      {
        id: 1,
        monitorId: 2,
        monitorName: 'Backup',
        origin: 'manual',
        startedAt: Date.now(),
        endedAt: null,
        acknowledgement: null,
      },
    ],
    nextBefore: null,
  };
  await act(() => vi.advanceTimersByTimeAsync(31_000));
  expect(await screen.findByText('1 incidente ativo')).toBeTruthy();
  expect(screen.getByRole('toolbar', { name: 'Controles da apresentação' })).toBeTruthy();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.queryByRole('img', { name: /QR/ })).toBeNull();
  down['/api/alerts/incidents'] = { items: [], nextBefore: null };
  down['/api/service-status'] = { 2: { status: 'available', latencyMs: 5, lastAttempt: null } };
  await act(() => vi.advanceTimersByTimeAsync(31_000));
  expect(await screen.findByText(/Recuperado: Backup/)).toBeTruthy();
  expect(screen.queryByText('1 incidente ativo')).toBeNull();
});

it('interrupts until recovery when asked, holding the rotation and the manual pause', async () => {
  const base = presetProfile('custom', 'Sala');
  saveStore(window.localStorage, storeKey('here', 'me'), {
    preferred: null,
    schedule: [],
    profiles: [{ ...base, incidents: { ...base.incidents, mode: 'persistent' } }],
  });
  const down: Record<string, unknown> = { ...installation };
  stubApi(undefined, down);
  window.history.replaceState(null, '', '/tv');
  render(<App />);
  await picker();
  const start = await screen.findByRole('button', { name: 'Iniciar Sala' });
  vi.useFakeTimers({ shouldAdvanceTime: true });
  fireEvent.click(start);
  await title('Visão geral');
  fireEvent.keyDown(window, { key: ' ' });
  down['/api/alerts/incidents'] = {
    items: [
      {
        id: 1,
        monitorId: 2,
        monitorName: 'Backup',
        origin: 'manual',
        startedAt: Date.now(),
        endedAt: null,
        acknowledgement: null,
      },
    ],
    nextBefore: null,
  };
  await act(() => vi.advanceTimersByTimeAsync(31_000));
  expect((await screen.findByRole('alert')).textContent).toContain('Backup');
  expect(screen.queryByRole('heading', { name: 'Visão geral' })).toBeNull();
  down['/api/alerts/incidents'] = { items: [], nextBefore: null };
  down['/api/service-status'] = {
    2: { status: 'available', latencyMs: 5, lastAttempt: null },
  };
  await act(() => vi.advanceTimersByTimeAsync(31_000));
  expect(await title('Visão geral')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Retomar rotação' })).toBeTruthy();
});

it('marks old figures without calling anything down, then says the connection is back', async () => {
  const reads: Record<string, unknown> = { ...installation };
  stubApi(undefined, reads);
  window.history.replaceState(null, '', '/tv');
  render(<App />);
  await picker();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  fireEvent.click(screen.getByRole('button', { name: /^Personalizado/ }));
  await title('Visão geral');
  fireEvent.keyDown(window, { key: ' ' });
  // A backend that answers nonsense is, to the display, a lost server.
  reads['/api/services'] = { broken: true };
  await act(() => vi.advanceTimersByTimeAsync(31_000));
  expect(await screen.findByText(/Reconectando ao Homora/)).toBeTruthy();
  expect(screen.getByText('Estes dados estão desatualizados')).toBeTruthy();
  expect(screen.queryByText(/incidente/)).toBeNull();
  reads['/api/services'] = services;
  await act(() => vi.advanceTimersByTimeAsync(12_000));
  expect(await screen.findByText('Conexão restabelecida.')).toBeTruthy();
});

it('removes what was presented when the session expires', async () => {
  let expired = false;
  stubApi(() => !expired, installation);
  const answer = globalThis.fetch;
  vi.stubGlobal('fetch', async (input: string, init?: RequestInit) =>
    expired && !input.startsWith('/api/auth/')
      ? new Response('{"code":"auth-required"}', { status: 401 })
      : answer(input, init),
  );
  window.history.replaceState(null, '', '/tv');
  render(<App />);
  await picker();
  vi.useFakeTimers({ shouldAdvanceTime: true });
  fireEvent.click(screen.getByRole('button', { name: /^Personalizado/ }));
  await title('Visão geral');
  fireEvent.keyDown(window, { key: 'ArrowRight' });
  expect(await screen.findByText('Media')).toBeTruthy();
  expired = true;
  await act(() => vi.advanceTimersByTimeAsync(31_000));
  await screen.findByRole('button', { name: 'Entrar' });
  expect(screen.queryByText('Media')).toBeNull();
  expect(window.location.search).toBe('?returnTo=%2Ftv');
});

it('applies the scheduled profile, dimming and rest only once presenting', async () => {
  const night = presetProfile('ambient', 'Noite');
  const always = { days: [0, 1, 2, 3, 4, 5, 6], from: '00:00', to: '00:00', level: 0.4 };
  saveStore(window.localStorage, storeKey('here', 'me'), {
    preferred: null,
    profiles: [night],
    schedule: [
      { ...always, id: 'p', kind: 'profile', profileId: night.id },
      { ...always, id: 'd', kind: 'dim', profileId: null },
      { ...always, id: 'r', kind: 'rest', profileId: null },
    ],
  });
  stubApi(undefined, installation);
  window.history.replaceState(null, '', '/tv');
  render(<App />);
  await picker();
  expect(document.querySelector('[data-tv-dim]')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /^Personalizado/ }));
  fireEvent.click(await screen.findByRole('button', { name: 'Voltar à apresentação' }));
  expect(await title('Ambiente')).toBeTruthy();
  expect(document.querySelector('[data-tv-dim="0.4"]')).toBeTruthy();
});

it('takes away a service from every screen and its preview as soon as it is excluded', async () => {
  await present(/^Personalizado/);
  await title('Visão geral');
  fireEvent.keyDown(window, { key: 'ArrowRight' });
  expect(await screen.findByText('Media')).toBeTruthy();
  fireEvent.keyDown(window, { key: 's' });
  fireEvent.mouseDown(await screen.findByRole('tab', { name: 'Privacidade' }), { button: 0 });
  const left = await screen.findByRole('group', { name: 'Serviços deixados de fora' });
  fireEvent.click(within(left).getByRole('checkbox', { name: 'Media' }));
  fireEvent.click(screen.getByRole('button', { name: 'Concluir' }));
  await title('Serviços');
  expect(screen.queryByText('Media')).toBeNull();
  expect(document.body.innerHTML).not.toContain('Media');
  expect(screen.getByText('Backup')).toBeTruthy();
});

it('shows only totals in Discreet, with no name left anywhere in the page', async () => {
  const base = presetProfile('custom', 'Visitas');
  saveStore(window.localStorage, storeKey('here', 'me'), {
    preferred: null,
    schedule: [],
    profiles: [{ ...base, privacy: { ...base.privacy, mode: 'discreet' } }],
  });
  stubApi(undefined, installation);
  window.history.replaceState(null, '', '/tv');
  render(<App />);
  await picker();
  fireEvent.click(await screen.findByRole('button', { name: 'Iniciar Visitas' }));
  await title('Visão geral');
  fireEvent.keyDown(window, { key: 'ArrowRight' });
  expect(await screen.findByText('Monitorados: 3')).toBeTruthy();
  for (const hidden of ['Media', 'Backup', 'Router', 'service.example'])
    expect(document.body.innerHTML).not.toContain(hidden);
});

it('presents an empty installation, with no integration', async () => {
  stubApi(undefined, {
    '/api/service-status': {},
    '/api/alerts/incidents': { items: [], nextBefore: null },
    '/api/maintenance': { windows: [] },
  });
  window.history.replaceState(null, '', '/tv');
  render(<App />);
  await picker();
  fireEvent.click(screen.getByRole('button', { name: /^Operações/ }));
  expect(await screen.findByText('Nada é monitorado ainda')).toBeTruthy();
});

it('keeps working where the browser has no full screen or audio', async () => {
  vi.stubGlobal('AudioContext', null);
  const request = document.documentElement.requestFullscreen;
  Object.defineProperty(document.documentElement, 'requestFullscreen', {
    configurable: true,
    value: undefined,
  });
  await present(/^Personalizado/);
  await title('Visão geral');
  expect(screen.queryByRole('button', { name: 'Tela cheia' })).toBeNull();
  fireEvent.keyDown(window, { key: 'f' });
  fireEvent.keyDown(window, { key: 's' });
  fireEvent.click(await screen.findByRole('tab', { name: 'Incidentes' }), { button: 0 });
  Object.defineProperty(document.documentElement, 'requestFullscreen', {
    configurable: true,
    value: request,
  });
});
