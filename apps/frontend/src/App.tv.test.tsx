// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { toast } from 'sonner';
import { App } from './App';
import { authStatus } from '@/test-api-responses';

afterEach(() => {
  cleanup();
  toast.dismiss();
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function stubApi(authenticated = () => true) {
  vi.stubGlobal(
    'fetch',
    vi.fn<(url: string) => Promise<unknown>>(async (url: string) => {
      if (url === '/api/auth/status')
        return { ok: true, json: async () => authStatus({ authenticated: authenticated() }) };
      if (url === '/api/auth/sign-in/email') return { ok: true, json: async () => ({}) };
      return { ok: true, json: async () => [] };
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
  act(() => vi.advanceTimersByTime(5000));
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
