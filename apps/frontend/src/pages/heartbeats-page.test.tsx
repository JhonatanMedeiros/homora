// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { setLocale } from '@/i18n';
import { HeartbeatsPage } from './heartbeats-page';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('shows an empty state and previews a heartbeat before saving', async () => {
  setLocale('en');
  const requests: { url: string; body: unknown }[] = [];
  const responses: Record<string, (init?: RequestInit) => Response> = {
    '/api/heartbeats': () => new Response('[]', { status: 200 }),
    '/api/services': () => new Response('[]', { status: 200 }),
    '/api/heartbeats/preview': (init) => {
      requests.push({ url: '/api/heartbeats/preview', body: JSON.parse(String(init?.body)) });
      return new Response(
        JSON.stringify([{ scheduledAt: 1_800_000_000_000, deadline: 1_800_000_060_000 }]),
        { status: 200 },
      );
    },
  };
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => Promise.resolve(responses[url](init))),
  );
  render(<HeartbeatsPage />, { wrapper: MemoryRouter });
  expect(await screen.findByText('No heartbeats yet')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Add heartbeat' }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText('Name'), { target: { value: 'Backup job' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Preview deadlines' }));
  expect(await within(dialog).findByText('Next scheduled times and deadlines')).toBeTruthy();
  expect(requests[0]).toMatchObject({
    url: '/api/heartbeats/preview',
    body: { schedule: { kind: 'interval', intervalMs: 3_600_000 }, toleranceMs: 300_000 },
  });
  fireEvent.change(within(dialog).getByLabelText('Tolerance in minutes'), {
    target: { value: '6' },
  });
  expect(within(dialog).queryByText('Next scheduled times and deadlines')).toBeNull();
});
