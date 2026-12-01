// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { setLocale } from '@/i18n';
import { LocalContainerState } from './local-container-state';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function stub(configured: boolean, saveStatus = 204) {
  const calls: { method: string; body?: string }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init?: RequestInit) => {
      calls.push({ method: init?.method ?? 'GET', body: init?.body as string | undefined });
      const status = init?.method === 'PUT' ? saveStatus : 200;
      return {
        ok: status < 400,
        status,
        json: async () => ({ local: { configured, enabled: false }, sources: [] }),
      };
    }),
  );
  return calls;
}

it('turns local container state on only when asked', async () => {
  setLocale('en');
  const calls = stub(true);
  render(<LocalContainerState />);
  const toggle = await screen.findByRole('switch', {
    name: 'Share container state with widgets and device apps',
  });
  expect(toggle.getAttribute('aria-checked')).toBe('false');
  expect(calls).toEqual([{ method: 'GET', body: undefined }]);
  fireEvent.click(toggle);
  await waitFor(() => expect(toggle.getAttribute('aria-checked')).toBe('true'));
  expect(calls[1]).toEqual({ method: 'PUT', body: '{"enabled":true}' });
});

it('keeps the setting off and reports a failed save', async () => {
  setLocale('pt-BR');
  stub(true, 500);
  render(<LocalContainerState />);
  const toggle = await screen.findByRole('switch');
  fireEvent.click(toggle);
  expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível');
  expect(toggle.getAttribute('aria-checked')).toBe('false');
});

it('shows nothing without local Docker access', async () => {
  const calls = stub(false);
  const view = render(<LocalContainerState />);
  await waitFor(() => expect(calls).toHaveLength(1));
  expect(view.container.textContent).toBe('');
});
