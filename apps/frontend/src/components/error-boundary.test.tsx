// @vitest-environment happy-dom
import { render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ErrorBoundary } from './error-boundary';
import { setLocale } from '@/i18n';

function Broken(): never {
  throw new Error('private detail');
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  setLocale('en');
});

it('shows a localized recovery screen without exposing the exception', () => {
  setLocale('pt-BR');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const fetch = vi.fn<typeof globalThis.fetch>(async () => Response.json({ ok: true }));
  vi.stubGlobal('fetch', fetch);
  render(
    <ErrorBoundary>
      <Broken />
    </ErrorBoundary>,
  );
  expect(screen.getByRole('heading', { name: 'Algo deu errado' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Recarregar página' })).toBeTruthy();
  expect(screen.queryByText('private detail')).toBeNull();
  // The failure is handed to Homora's own server, without its message.
  expect(String(fetch.mock.calls[0][0])).toContain('/api/telemetry/errors');
  expect(String(fetch.mock.calls[0][1]?.body)).not.toContain('private detail');
});
