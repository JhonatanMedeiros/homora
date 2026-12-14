// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { toast } from 'sonner';
import { App } from '@/App';
import { authStatus } from '@/test-api-responses';
import { discardToolSession } from '@/features/workspace/toolbox/tool-session';

afterEach(() => {
  cleanup();
  toast.dismiss();
  discardToolSession();
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
});

function stub(authenticated: boolean) {
  vi.stubGlobal(
    'fetch',
    vi.fn<(url: string) => Promise<unknown>>(async (url: string) => {
      if (url === '/api/auth/status')
        return { ok: true, json: async () => authStatus({ authenticated }) };
      if (url === '/api/account')
        return { ok: true, json: async () => ({ name: 'Ada', email: 'ada@example.com' }) };
      return { ok: true, json: async () => [] };
    }),
  );
}

it('sends a signed-out visit to the tools catalog back to the same place after login', async () => {
  stub(false);
  window.history.replaceState(null, '', '/tools/cidr');
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Bem-vindo de volta.' })).toBeTruthy();
  expect(window.location.pathname).toBe('/login');
  expect(window.location.search).toBe(`?returnTo=${encodeURIComponent('/tools/cidr')}`);
});

it('opens the catalog when signed in and falls back for an unknown slug', async () => {
  stub(true);
  window.history.replaceState(null, '', '/tools');
  const view = render(<App />);
  expect(await screen.findByRole('heading', { name: 'Ferramentas' })).toBeTruthy();
  expect(screen.getByRole('navigation', { name: 'Navegação principal' })).toBeTruthy();
  cleanup();
  view.unmount();
  window.history.replaceState(null, '', '/tools/missing');
  render(<App />);
  expect(
    await screen.findByRole('heading', { name: 'Esta ferramenta não está disponível.' }),
  ).toBeTruthy();
  cleanup();
  window.history.replaceState(null, '', '/tools/Bad_Slug');
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Página não encontrada' })).toBeTruthy();
});
