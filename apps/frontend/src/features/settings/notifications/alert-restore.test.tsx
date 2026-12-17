// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AlertRestore } from './alert-restore';
import { setLocale } from '@/i18n/index';
import { queryClient } from '@/lib/server-state';

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

it('asks for confirmation before discarding restored work and refreshes its status', async () => {
  setLocale('en');
  const fetchMock = vi
    .fn<(url: string, init?: RequestInit) => Promise<unknown>>()
    .mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          pausedAt: 1000,
          snapshotAt: null,
          pendingDeliveries: 2,
          pendingFollowUps: 1,
          pendingCapacity: 3,
        }),
    })
    .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ ok: true }) })
    .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve(null) });
  vi.stubGlobal('fetch', fetchMock);
  render(<AlertRestore />);
  expect(await screen.findByText('Restored alerts are paused')).toBeTruthy();
  expect(screen.getByText(/backup date is not available/u)).toBeTruthy();
  expect(
    screen.getByText(
      /2 pending deliveries, 1 pending reminders or escalations and 3 pending capacity alerts/u,
    ),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Discard restored work' }));
  const dialog = await screen.findByRole('alertdialog');
  expect(within(dialog).getByText(/will be cancelled/u)).toBeTruthy();
  expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(0);
  fireEvent.click(within(dialog).getByRole('button', { name: 'Discard restored work' }));
  await waitFor(() => expect(screen.queryByText('Restored alerts are paused')).toBeNull());
  const posted = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST');
  expect(posted?.[1]?.body).toBe('{"choice":"discard"}');
});

it('keeps a failed status check visible and offers a retry', async () => {
  setLocale('en');
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
  render(<AlertRestore />);
  expect(
    await screen.findByText(/Could not check whether restored alerts are paused/u),
  ).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
});

it('shows a failed decision inside the confirmation dialog', async () => {
  setLocale('en');
  const fetchMock = vi
    .fn<(url: string, init?: RequestInit) => Promise<unknown>>()
    .mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          pausedAt: 1000,
          snapshotAt: null,
          pendingDeliveries: 2,
          pendingFollowUps: 1,
          pendingCapacity: 3,
        }),
    })
    .mockRejectedValueOnce(new Error('offline'));
  vi.stubGlobal('fetch', fetchMock);
  render(<AlertRestore />);
  fireEvent.click(await screen.findByRole('button', { name: 'Resume restored alerts' }));
  const dialog = await screen.findByRole('alertdialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Resume restored alerts' }));
  expect(await within(dialog).findByText(/choice could not be saved/u)).toBeTruthy();
  expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeTruthy();
});
