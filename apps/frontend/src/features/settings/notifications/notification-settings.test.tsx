// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { NotificationSettings } from './notification-settings';
import { setLocale } from '@/i18n/index';
import { notificationErrorMessage } from './use-notification-settings';
import type { NotificationChannel } from '@homora/contracts';

/** A saved channel as the server lists it. */
const channel = (
  fields: Pick<NotificationChannel, 'id' | 'name' | 'type'> & Partial<NotificationChannel>,
) =>
  ({
    locale: 'en',
    enabled: true,
    allowPrivate: false,
    includeUrl: false,
    lastSentAt: null,
    lastError: null,
    failures: 0,
    ...fields,
  }) satisfies NotificationChannel;

function stubNotificationFetch(fetchMock: (url: string, init: { body: string }) => unknown) {
  vi.stubGlobal('fetch', (url: string, init: { body: string }) =>
    url === '/api/notifications/smtp'
      ? Promise.resolve({ ok: true, json: () => Promise.resolve(null) })
      : fetchMock(url, init),
  );
}

it('creates a webhook without displaying its saved destination', async () => {
  setLocale('en');
  const fetchMock = vi
    .fn<
      (
        url: string,
        init: { body: string },
      ) => Promise<{ ok: boolean; json: () => Promise<unknown> }>
    >()
    .mockResolvedValueOnce({ ok: true, json: async () => [] })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => channel({ id: 1, name: 'Alerts', type: 'webhook' }),
    })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => [channel({ id: 1, name: 'Alerts', type: 'webhook' })],
    });
  stubNotificationFetch(fetchMock);
  render(<NotificationSettings />);
  await screen.findByText('No webhooks configured.');
  expect(screen.getByText('No Telegram channels configured.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Add webhook' }));
  fireEvent.change(screen.getByLabelText('Channel name'), { target: { value: 'Alerts' } });
  fireEvent.change(screen.getByLabelText('Webhook URL (HTTPS)'), {
    target: { value: 'https://hooks.example/secret' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save channel' }));
  await waitFor(() => expect(screen.getByText('Alerts')).toBeTruthy());
  expect(fetchMock.mock.calls[1][1].body).toContain('https://hooks.example/secret');
  expect(screen.queryByLabelText('Webhook URL (HTTPS)')).toBeNull();
});

it('opens the Telegram form separately and allows cancelling it', async () => {
  setLocale('en');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => [] }));
  render(<NotificationSettings />);
  await screen.findByText('No Telegram channels configured.');
  fireEvent.click(screen.getByRole('button', { name: 'Add Telegram' }));
  expect(screen.getByLabelText('Bot token')).toBeTruthy();
  expect(screen.getByLabelText('Message language').textContent).toContain('English');
  expect(screen.getByLabelText('Chat ID')).toBeTruthy();
  expect(screen.queryByLabelText('Webhook URL (HTTPS)')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.queryByLabelText('Bot token')).toBeNull();
});
it('creates an ntfy channel with an optional token and a Discord channel without one', async () => {
  setLocale('en');
  const fetchMock = vi
    .fn<
      (
        url: string,
        init: { body: string },
      ) => Promise<{ ok: boolean; json: () => Promise<unknown> }>
    >()
    .mockResolvedValueOnce({ ok: true, json: async () => [] })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => channel({ id: 1, name: 'Phone', type: 'ntfy' }),
    })
    .mockResolvedValueOnce({ ok: true, json: async () => [] })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => channel({ id: 2, name: 'Team', type: 'discord' }),
    })
    .mockResolvedValueOnce({ ok: true, json: async () => [] })
    .mockResolvedValueOnce({
      ok: true,
      json: async () => channel({ id: 3, name: 'Slack alerts', type: 'slack' }),
    })
    .mockResolvedValue({
      ok: true,
      json: async () => [channel({ id: 3, name: 'Slack alerts', type: 'slack' })],
    });
  stubNotificationFetch(fetchMock);
  render(<NotificationSettings />);
  await screen.findByText('No ntfy channels configured.');
  expect(screen.getByText('No Discord channels configured.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Add ntfy' }));
  expect(screen.getByLabelText('Access token (optional)')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Channel name'), { target: { value: 'Phone' } });
  fireEvent.change(screen.getByLabelText('Topic address (https://ntfy.sh/your-topic)'), {
    target: { value: 'https://ntfy.sh/homora' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save channel' }));
  await waitFor(() => expect(fetchMock.mock.calls[1][1].body).toContain('"type":"ntfy"'));
  expect(fetchMock.mock.calls[1][1].body).toContain('https://ntfy.sh/homora');
  expect(fetchMock.mock.calls[1][1].body).toContain('"locale":"en"');

  await waitFor(() => expect(screen.queryByLabelText('Access token (optional)')).toBeNull());
  fireEvent.click(screen.getByRole('button', { name: 'Add Discord' }));
  expect(screen.queryByLabelText('Access token (optional)')).toBeNull();
  fireEvent.change(screen.getByLabelText('Channel name'), { target: { value: 'Team' } });
  fireEvent.change(screen.getByLabelText('Discord webhook URL'), {
    target: { value: 'https://discord.com/api/webhooks/1/abc' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save channel' }));
  await waitFor(() => expect(fetchMock.mock.calls[3][1].body).toContain('"type":"discord"'));
  await waitFor(() => expect(screen.queryByLabelText('Discord webhook URL')).toBeNull());
  fireEvent.click(screen.getByRole('button', { name: 'Add Slack' }));
  fireEvent.change(screen.getByLabelText('Channel name'), { target: { value: 'Slack alerts' } });
  fireEvent.change(screen.getByLabelText('Slack incoming webhook URL'), {
    target: { value: 'https://hooks.slack.com/services/T/B/example' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save channel' }));
  expect(await screen.findByText('Slack alerts')).toBeTruthy();
  expect(fetchMock.mock.calls[5][1].body).toContain('"type":"slack"');
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('groups existing channels and edits one without revealing its secret', async () => {
  setLocale('en');
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        channel({ id: 1, name: 'Automation', type: 'webhook' }),
        channel({ id: 2, name: 'My chat', type: 'telegram', enabled: false }),
      ],
    }),
  );
  render(<NotificationSettings />);
  await screen.findByText('Automation');
  const telegram = screen.getByRole('region', { name: /Telegram/ });
  expect(telegram.textContent).toContain('My chat');
  expect(telegram.textContent).toContain('Disabled');
  fireEvent.click(within(telegram).getByRole('button', { name: 'Edit' }));
  expect((screen.getByLabelText('Bot token') as HTMLInputElement).value).toBe('');
  expect((screen.getByLabelText('Chat ID') as HTMLInputElement).value).toBe('');
  expect((screen.getByRole('button', { name: 'Add webhook' }) as HTMLButtonElement).disabled).toBe(
    true,
  );
});

it('filters channels by name or type and restores the list when cleared', async () => {
  setLocale('en');
  stubNotificationFetch(() =>
    Promise.resolve({
      ok: true,
      json: () =>
        Promise.resolve([
          channel({ id: 1, name: 'Homelab', type: 'webhook' }),
          channel({ id: 2, name: 'Phone', type: 'telegram' }),
        ]),
    }),
  );
  render(<NotificationSettings />);
  await screen.findByText('Homelab');
  const search = screen.getByLabelText('Search channels');
  fireEvent.change(search, { target: { value: 'phone' } });
  expect(screen.getByText('Phone')).toBeTruthy();
  expect(screen.queryByText('Homelab')).toBeNull();
  fireEvent.change(search, { target: { value: 'webhooks' } });
  expect(screen.getByText('Homelab')).toBeTruthy();
  expect(screen.queryByText('Phone')).toBeNull();
  fireEvent.change(search, { target: { value: 'missing' } });
  expect(screen.getByText('No channels match your search.')).toBeTruthy();
  fireEvent.change(search, { target: { value: '' } });
  expect(screen.getByText('Phone')).toBeTruthy();
  expect(screen.getByText('Homelab')).toBeTruthy();
});

it('localizes saved notification errors without exposing unknown messages', () => {
  setLocale('pt-BR');
  expect(notificationErrorMessage('Delivery failed')).toBe('Falha ao enviar a notificação.');
  expect(notificationErrorMessage('Queue full')).toBe('Fila de entrega cheia.');
  expect(notificationErrorMessage('HTTP 503')).toBe('HTTP 503');
  expect(notificationErrorMessage('unexpected')).toBe('Falha ao enviar a notificação.');
});

it('displays a translated saved error in the notification list', async () => {
  setLocale('pt-BR');
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        {
          id: 1,
          name: 'Alertas',
          type: 'discord',
          locale: 'pt-BR',
          enabled: true,
          allowPrivate: false,
          includeUrl: false,
          lastSentAt: null,
          lastError: 'Queue full',
          failures: 2,
        },
      ],
    }),
  );
  render(<NotificationSettings />);
  expect(await screen.findByText(/Fila de entrega cheia/)).toBeTruthy();
});
