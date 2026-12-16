import { createHmac } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { eq, sql } from 'drizzle-orm';
import { notificationChannels, syncDatabase } from '@homora/db';
import { sendEmail, type createSmtpSettings } from '../smtp/index.js';
import { notificationSubject, notificationText } from '../notification-i18n.js';
import { getAuthorizedResponse, type AuthorizedResponse } from '../../../core/network/index.js';
import type { TransportNotificationEvent } from '../notification-transitions.js';
import type { NotificationChannel } from '../channels/index.js';
import type { Log } from '../../../core/logger.js';
import type { AlertGroupSummary } from '../groups/index.js';

class DeliveryHttpError extends Error {
  readonly status: number;
  readonly retryAfterSeconds: number | undefined;

  constructor(status: number, retryAfterSeconds?: number) {
    super(`HTTP ${status}`);
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export type NotificationCredentials = {
  destination?: string;
  token?: string;
  chatId?: string;
  signingSecret?: string;
  recipients?: string[];
};

type TransportContext = {
  db: DatabaseSync;
  log: Log;
  smtp?: ReturnType<typeof createSmtpSettings>;
  credentials: (channel: NotificationChannel) => NotificationCredentials;
};

function makePayload(
  channel: NotificationChannel,
  event: TransportNotificationEvent,
  serviceUrl: string,
  secret: NotificationCredentials,
  message: string,
  text: string,
  group?: AlertGroupSummary,
) {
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
    const topic = decodeURIComponent(url.pathname.replaceAll(/^\/+|\/+$/gu, ''));
    destination = `${url.origin}/`;
    payload = {
      topic,
      title: event.service.name,
      message: `${message}${channel.include_url && serviceUrl ? `\n${serviceUrl}` : ''}`,
      priority:
        event.event === 'down' || event.event === 'reported' || event.event === 'capacity-critical'
          ? 4
          : 3,
      tags: [
        event.event === 'down' || event.event === 'capacity-critical'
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
      ...(group ? { group } : {}),
      service: { ...event.service, ...(channel.include_url ? { url: serviceUrl } : {}) },
    };
  }
  return { destination, headers, payload };
}

function validateResponse(channel: NotificationChannel, response: AuthorizedResponse) {
  if (response.status < 200 || response.status >= 300)
    throw new DeliveryHttpError(response.status, response.retryAfterSeconds);
  if (channel.type === 'slack' && response.body !== 'ok') throw new Error('Slack response invalid');
  if (channel.type === 'telegram') {
    const parsed = z
      .object({ ok: z.literal(true) })
      .safeParse(JSON.parse(response.body) as unknown);
    if (!parsed.success) throw new Error('Telegram response invalid');
  }
}

async function deliver(
  context: TransportContext,
  channel: NotificationChannel,
  event: TransportNotificationEvent,
  serviceUrl: string,
  group?: AlertGroupSummary,
) {
  const { credentials, smtp } = context;
  const secret = credentials(channel);
  const message = notificationText(channel.locale, event, group);
  const text = `${message}${channel.include_url && serviceUrl ? `\n${serviceUrl}` : ''}`;
  if (channel.type === 'email') {
    if (!smtp || !secret.recipients) throw new Error('SMTP unavailable');
    await sendEmail(
      smtp,
      secret.recipients,
      notificationSubject(channel.locale, event, group),
      text,
    );
    return;
  }
  const prepared = makePayload(channel, event, serviceUrl, secret, message, text, group);
  const { destination, payload } = prepared;
  let { headers } = prepared;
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
  validateResponse(channel, response);
}

const safeError = (error: unknown) =>
  error instanceof Error && /^HTTP \d{3}$/u.test(error.message) ? error.message : 'Delivery failed';

async function attempt(
  context: TransportContext,
  channel: NotificationChannel,
  event: TransportNotificationEvent,
  url: string,
  group?: AlertGroupSummary,
) {
  const { db, log } = context;
  try {
    await deliver(context, channel, event, url, group);
    syncDatabase(db)
      .update(notificationChannels)
      .set({ lastSentAt: new Date().toISOString(), lastError: null, failures: 0 })
      .where(eq(notificationChannels.id, channel.id))
      .run();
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
    syncDatabase(db)
      .update(notificationChannels)
      .set({ lastError: message, failures: sql`${notificationChannels.failures} + 1` })
      .where(eq(notificationChannels.id, channel.id))
      .run();
    return {
      message,
      retryable:
        !(error instanceof DeliveryHttpError) ||
        error.status === 408 ||
        error.status === 429 ||
        error.status >= 500,
      retryAfterMs:
        error instanceof DeliveryHttpError && error.status === 429
          ? Math.min(3600, Math.max(0, error.retryAfterSeconds ?? 0)) * 1000
          : 0,
    };
  }
}

export function createNotificationTransport(context: TransportContext) {
  return attempt.bind(null, context);
}
