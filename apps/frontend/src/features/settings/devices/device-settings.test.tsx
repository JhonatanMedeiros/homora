// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { DeviceSettings } from './device-settings';
import { setLocale } from '@/i18n/index';
import { queryClient } from '@/lib/server-state';

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

const device = { id: 'a1', name: 'Watch', createdAt: 1_700_000_000_000, lastUsedAt: null };
const ok = (body: unknown) => ({ ok: true, json: async () => body });
const installFetch = (deviceFetch: (...args: never[]) => unknown) =>
  vi.stubGlobal('fetch', (url: string, init: never) =>
    url === '/api/device-reviews'
      ? Promise.resolve(ok({ devices: [] }))
      : deviceFetch(url as never, init),
  );

const create = async () => {
  installFetch(
    vi
      .fn()
      .mockResolvedValueOnce(ok({ devices: [] }))
      .mockResolvedValueOnce(ok({ ...device, token: 'hmd_example' }))
      .mockResolvedValueOnce(ok({ devices: [device] })),
  );
  render(<DeviceSettings />);
  await screen.findByText('No device has access.');
  fireEvent.change(screen.getByLabelText('Device name'), { target: { value: 'Watch' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create token' }));
  await screen.findByLabelText('Device token');
};

it('shows a new token once and hides it when done', async () => {
  setLocale('en');
  const fetchMock = vi
    .fn<
      (
        url: string,
        init: { body: string },
      ) => Promise<{ ok: boolean; json: () => Promise<unknown> }>
    >()
    .mockResolvedValueOnce(ok({ devices: [] }))
    .mockResolvedValueOnce(ok({ ...device, token: 'hmd_example' }))
    .mockResolvedValueOnce(ok({ devices: [device] }));
  installFetch(fetchMock);
  render(<DeviceSettings />);
  await screen.findByText('No device has access.');
  fireEvent.change(screen.getByLabelText('Device name'), { target: { value: 'Watch' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create token' }));
  expect(((await screen.findByLabelText('Device token')) as HTMLInputElement).value).toBe(
    'hmd_example',
  );
  expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ name: 'Watch' });
  await screen.findByText(/Never used/);
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  expect(screen.queryByLabelText('Device token')).toBeNull();
});

it('offers a QR code for a new token only over HTTPS', async () => {
  setLocale('en');
  const code = { name: 'QR code to connect the phone app' };

  await create();
  expect(screen.queryByRole('img', code)).toBeNull();
  expect(
    screen.getByText('Open Homora over HTTPS to connect the phone app with a QR code.'),
  ).toBeTruthy();
  cleanup();

  vi.stubGlobal('location', { protocol: 'https:', origin: 'https://homora.example.com' });
  await create();
  expect(screen.getByRole('img', code)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  expect(screen.queryByRole('img', code)).toBeNull();
});

it('revokes a device only after confirmation', async () => {
  setLocale('en');
  const fetchMock = vi
    .fn<
      (
        url: string,
        init: { body: string },
      ) => Promise<{ ok: boolean; json: () => Promise<unknown> }>
    >()
    .mockResolvedValueOnce(ok({ devices: [device] }))
    .mockResolvedValueOnce(ok(null))
    .mockResolvedValueOnce(ok({ devices: [] }));
  installFetch(fetchMock);
  render(<DeviceSettings />);
  fireEvent.click(await screen.findByRole('button', { name: 'Revoke' }));
  expect(fetchMock).toHaveBeenCalledTimes(1);
  const dialog = screen.getByRole('alertdialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Revoke' }));
  await waitFor(() => expect(screen.getByText('No device has access.')).toBeTruthy());
  expect(fetchMock.mock.calls[1]).toEqual(['/api/devices/a1', { method: 'DELETE' }]);
});

it('explains why a token could not be created', async () => {
  setLocale('en');
  installFetch(
    vi
      .fn()
      .mockResolvedValueOnce(ok({ devices: [] }))
      .mockResolvedValueOnce({ ok: false, json: async () => ({ code: 'device-limit' }) }),
  );
  render(<DeviceSettings />);
  await screen.findByText('No device has access.');
  fireEvent.change(screen.getByLabelText('Device name'), { target: { value: 'Watch' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create token' }));
  expect((await screen.findByRole('alert')).textContent).toContain('maximum 20');
});
