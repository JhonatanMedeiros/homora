// @vitest-environment happy-dom
import '@/test-app-chunks';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { App } from './App';
import { getLocale, setLocale } from './i18n';
import { authStatus } from '@/test-api-responses';

beforeEach(() => setLocale('en'));
afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
  setLocale('pt-BR');
});

it('displays the interface in English and switches to Portuguese without reload', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url === '/api/auth/status')
        return { ok: true, json: async () => authStatus({ authenticated: false }) };
      return { ok: true, json: async () => [] };
    }),
  );
  render(<App />);
  expect(await screen.findByRole('button', { name: 'Sign in' })).toBeTruthy();
  fireEvent.pointerDown(screen.getByRole('button', { name: 'Language: English' }), {
    button: 0,
    ctrlKey: false,
  });
  expect(screen.getByRole('menuitemradio', { name: 'English' }).getAttribute('aria-checked')).toBe(
    'true',
  );
  fireEvent.click(screen.getByRole('menuitemradio', { name: 'Português (Brasil)' }));
  expect(await screen.findByRole('button', { name: 'Entrar' })).toBeTruthy();
  expect(getLocale()).toBe('pt-BR');
});

it('keeps management and settings accessible in English', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url === '/api/auth/status') return { ok: true, json: async () => authStatus() };
      return { ok: true, json: async () => [] };
    }),
  );
  render(<App />);
  const rail = await screen.findByRole('navigation', { name: 'Main navigation' });
  fireEvent.click(within(rail).getByRole('button', { name: 'Settings' }));
  expect(await screen.findByRole('heading', { name: 'Settings' })).toBeTruthy();
  fireEvent.click(within(rail).getByRole('button', { name: 'Home' }));
  expect(screen.getByRole('heading', { name: 'Everything in its place.' })).toBeTruthy();
});
