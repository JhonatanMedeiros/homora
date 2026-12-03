import type { DatabaseSync } from 'node:sqlite';
import { createHmac } from 'node:crypto';
import { z } from 'zod';
import { sendEmail } from './smtp-delivery.js';
import type { createSmtpSettings } from './smtp-settings.js';
import { notificationText } from './notification-i18n.js';
import { getAuthorizedResponse } from '../network/index.js';
import type { NotificationEvent } from './notification-transitions.js';

import type { NotificationChannel } from './notification-channels.js';
import { noopLog, type Log } from '../logger.js';

type NotificationCredentials = {
  destination?: string;
  token?: string;
  chatId?: string;
  signingSecret?: string;
  recipients?: string[];
};

type Job = { channelId: number; event: NotificationEvent; url: string };
const maxQueue = 100;

/** Keeps outbound notification requests, retries, and queue lifecycle away from channel CRUD. */
export function createNotificationDelivery(
  db: DatabaseSync,
  {
    row,
    credentials,
  }: {
    row: (id: number) => NotificationChannel | undefined;
    credentials: (channel: NotificationChannel) => NotificationCredentials;
  },
  log: Log = noopLog,
  smtp?: ReturnType<typeof createSmtpSettings>,
) {
  let stopped = false;
  let working = false;
  let pending: Promise<void> | undefined;
  const queue: Job[] = [];

  async function deliver(
    channel: NotificationChannel,
    event: NotificationEvent,
    serviceUrl: string,
  ) {
    const secret = credentials(channel);
    const message = notificationText(channel.locale, event);
    const text = `${message}${channel.include_url && serviceUrl ? `\n${serviceUrl}` : ''}`;
    if (channel.type === 'email') {
      if (!smtp || !secret.recipients) throw new Error('SMTP unavailable');
      const name = event.service.name.replaceAll(/[\r\n]+/gu, ' ').slice(0, 120);
      const state =
        channel.locale === 'pt-BR'
          ? event.event === 'down'
            ? 'Indisponível'
            : 'Recuperado'
          : event.event === 'down'
            ? 'Down'
            : 'Recovered';
      await sendEmail(smtp, secret.recipients, `Homora: ${name} — ${state}`, text);
      return;
    }
    let destination = secret.destination!;
    let headers: Record<string, string> | undefined;
    let payload: unknown;
    if (channel.type === 'telegram') {
      destination = `https://api.telegram.org/bot${secret.token}/sendMessage`;
      payload = { chat_id: secret.chatId, text };
    } else if (channel.type === 'discord') {
      payload = { content: text.slice(0, 2000), allowed_mentions: { parse: [] } };
    } else if (channel.type === 'slack') {
      payload = {
        text: text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;'),
      };
    } else if (channel.type === 'ntfy') {
      // ntfy's JSON publishing: the topic is the path of the address, the request goes to the server root.
      const url = new URL(secret.destination!);
      const topic = decodeURIComponent(url.pathname.replaceAll(/^\/+|\/+$/g, ''));
      destination = `${url.origin}/`;
      payload = {
        topic,
        title: event.service.name,
        message: `${message}${channel.include_url && serviceUrl ? `\n${serviceUrl}` : ''}`,
        priority: event.event === 'down' || event.event === 'reported' ? 4 : 3,
        tags: [
          event.event === 'down'
            ? 'rotating_light'
            : event.event === 'reported'
              ? 'loudspeaker'
              : 'white_check_mark',
        ],
      };
      if (secret.token) headers = { authorization: `Bearer ${secret.token}` };
    } else {
      payload = {
        ...event,
        service: { ...event.service, ...(channel.include_url ? { url: serviceUrl } : {}) },
      };
    }
    const jsonBody = JSON.stringify(payload);
    if (channel.type === 'webhook' && secret.signingSecret) {
      const timestamp = String(Math.floor(Date.now() / 1000));
      headers = {
        'X-Homora-Timestamp': timestamp,
        'X-Homora-Signature': `sha256=${createHmac('sha256', secret.signingSecret).update(`${timestamp}.${jsonBody}`).digest('hex')}`,
      };
    }
    const response = await getAuthorizedResponse(
      destination,
      {
        origins: [new URL(destination).origin],
        allowPrivate:
          !!channel.allow_private && (channel.type === 'webhook' || channel.type === 'ntfy'),
      },
      {
        timeoutMs: 5000,
        maxBodyBytes: 16384,
        jsonBody,
        ...(headers ? { headers } : {}),
      },
    );
    if (response.status < 200 || response.status >= 300) throw new Error(`HTTP ${response.status}`);
    if (channel.type === 'slack' && response.body !== 'ok')
      throw new Error('Slack response invalid');
    if (channel.type === 'telegram') {
      const parsed = z
        .object({ ok: z.literal(true) })
        .safeParse(JSON.parse(response.body) as unknown);
      if (!parsed.success) throw new Error('Telegram response invalid');
    }
  }

  const safeError = (error: unknown) =>
    error instanceof Error && /^HTTP \d{3}$/.test(error.message)
      ? error.message
      : 'Delivery failed';

  async function attempt(channel: NotificationChannel, event: NotificationEvent, url: string) {
    try {
      await deliver(channel, event, url);
      db.prepare(
        'UPDATE notification_channels SET last_sent_at=?,last_error=NULL,failures=0 WHERE id=?',
      ).run(new Date().toISOString(), channel.id);
      return null;
    } catch (error) {
      const message = safeError(error);
      // Channel id and type only: the destination and token live in the vault and the URL.
      log.warn(
        {
          channel: channel.id,
          channelType: channel.type,
          event: event.event,
          service: event.service.id,
          errorMessage: message,
        },
        'notification delivery failed',
      );
      db.prepare(
        'UPDATE notification_channels SET last_error=?,failures=failures+1 WHERE id=?',
      ).run(message, channel.id);
      return message;
    }
  }

  async function attemptWithRetryDelay(channel: NotificationChannel, job: Job, tries: number) {
    const result = await attempt(channel, job.event, job.url);
    if (result && tries < 2 && channel.type === 'webhook' && credentials(channel).signingSecret) {
      const delay = 1000 - (Date.now() % 1000);
      await new Promise<void>((resolve) => {
        setTimeout(resolve, delay);
      });
    }
    return result;
  }

  async function drain() {
    if (working || stopped) return;
    working = true;
    try {
      while (!stopped && queue.length > 0) {
        const job = queue.shift()!;
        for (let tries = 0; tries < 3 && !stopped; tries++) {
          const channel = row(job.channelId);
          if (!channel || !channel.enabled) break;
          if (!(await attemptWithRetryDelay(channel, job, tries))) break;
        }
      }
    } catch (error) {
      // A storage or delivery failure never propagates to the monitor.
      log.error({ err: error }, 'notification queue stopped on an unexpected error');
    } finally {
      working = false;
    }
  }

  function publish(
    events: NotificationEvent[],
    services: readonly { id: number; url: string | null }[],
  ) {
    const channels = db
      .prepare('SELECT id FROM notification_channels WHERE enabled=1 ORDER BY id')
      .all() as { id: number }[];
    for (const event of events)
      for (const channel of channels) {
        if (queue.length >= maxQueue) {
          log.warn({ channel: channel.id }, 'notification queue full; event dropped');
          db.prepare(
            "UPDATE notification_channels SET last_error='Queue full',failures=failures+1 WHERE id=?",
          ).run(channel.id);
          continue;
        }
        queue.push({
          channelId: channel.id,
          event,
          url: services.find((service) => service.id === event.service.id)?.url ?? '',
        });
      }
    if (!working) pending = drain();
  }

  function test(id: number) {
    const channel = row(id);
    if (!channel) return;
    const event: NotificationEvent = {
      event: 'down',
      service: { id: 0, name: 'Homora test', category: '' },
      status: 'unavailable',
      reason: 'unchecked',
      httpStatus: null,
      latencyMs: null,
      at: new Date().toISOString(),
    };
    return attempt(channel, event, '');
  }

  async function stop() {
    stopped = true;
    queue.length = 0;
    await pending;
  }

  return { publish, test, stop };
}
