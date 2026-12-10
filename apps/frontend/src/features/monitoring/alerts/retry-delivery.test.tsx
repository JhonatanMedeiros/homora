// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { setLocale } from '@/i18n';
import { queryClient } from '@/lib/server-state';
import { RetryDelivery } from './retry-delivery';

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});
it('asks before queuing a retry', async () => {
  setLocale('en');
  const fetchMock = vi
    .fn<(url: string, init?: RequestInit) => Promise<unknown>>()
    .mockResolvedValue({ ok: true, json: () => Promise.resolve({ id: 22 }) });
  vi.stubGlobal('fetch', fetchMock);
  render(<RetryDelivery id={21} />);
  fireEvent.click(screen.getByRole('button', { name: 'Retry delivery' }));
  const dialog = await screen.findByRole('alertdialog');
  expect(fetchMock).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Retry delivery' }));
  await waitFor(() =>
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/alerts/deliveries/21/retry',
      expect.objectContaining({ method: 'POST' }),
    ),
  );
});
