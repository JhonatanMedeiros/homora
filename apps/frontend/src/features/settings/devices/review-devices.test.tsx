// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { setLocale } from '@/i18n/index';
import { queryClient } from '@/lib/server-state';
import { ReviewDevices } from './review-devices';

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

it('requires explicit confirmation before showing a one-time phone review token', async () => {
  setLocale('en');
  vi.stubGlobal('location', { protocol: 'https:', origin: 'https://homora.example.test' });
  const id = '1'.repeat(32);
  const token = `hmr_${'a'.repeat(43)}`;
  const fetchMock = vi.fn<
    (
      url: string,
      init?: { method?: string },
    ) => Promise<{ ok: boolean; json: () => Promise<unknown> }>
  >(async (url, init) => ({
    ok: true,
    json: async () =>
      init?.method === 'POST'
        ? { id, deviceId: id, name: 'Phone', createdAt: 1, lastUsedAt: null, token }
        : { devices: [] },
  }));
  vi.stubGlobal('fetch', fetchMock);
  render(<ReviewDevices devices={[{ id, name: 'Phone', createdAt: 1, lastUsedAt: null }]} />);
  fireEvent.click(screen.getByRole('button', { name: 'Grant review access' }));
  expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
  const dialog = screen.getByRole('alertdialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Grant review access' }));
  expect(((await screen.findByLabelText('Review token')) as HTMLInputElement).value).toBe(token);
  expect(screen.getByRole('img', { name: 'QR code for phone proposal review' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  expect(screen.queryByLabelText('Review token')).toBeNull();
});
