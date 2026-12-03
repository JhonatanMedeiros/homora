import type { DatabaseSync } from 'node:sqlite';
import type { Service } from '@homora/shared';
import { z } from 'zod';
import { notificationText } from './notification-i18n.js';
import { getAuthorizedResponse } from '../network/index.js';
import type { NotificationEvent } from './notification-transitions.js';

import type { NotificationChannel } from './notification-channels.js';
import { noopLog, type Log } from '../logger.js';

type NotificationCredentials = {
  destination?: string;
  token?: string;
  chatId?: string;
};

type Job = { channelId: number; event: NotificationEvent; url: string };
type ChannelQueue = {
  jobs: Job[];
  working: boolean;
  pending?: Promise<void>;
};
export type NotificationDeliveryOptions = {
  /** Base delay in ms before the first retry (doubles on each retry). */
  retryBaseDelayMs?: number;
  /** Injectable sleep for fast deterministic tests. */
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>;
};

const maxQueue = 100;
const maxAttempts = 3;
const defaultRetryBaseDelayMs = 150;

function defaultSleep(ms: number, signal: AbortSignal): Promise<void> {
  if (ms <= 0 || signal.aborted) return Promise.resolve();
  return new Promise((resolve) => {
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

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
  options: NotificationDeliveryOptions = {},
) {
  const retryBaseDelayMs = options.retryBaseDelayMs ?? defaultRetryBaseDelayMs;
  const sleep = options.sleep ?? defaultSleep;
  let stopped = false;
  const stopController = new AbortController();
  const queues = new Map<number, ChannelQueue>();

  function queueFor(channelId: number): ChannelQueue {
    let entry = queues.get(channelId);
    if (!entry) {
      entry = { jobs: [], working: false };
      queues.set(channelId, entry);
    }
    return entry;
  }

  async function deliver(
    channel: NotificationChannel,
    event: NotificationEvent,
    serviceUrl: string,
  ) {
    const secret = credentials(channel);
    const message = notificationText(channel.locale, event);
    const text = `${message}${channel.include_url && serviceUrl ? `\n${serviceUrl}` : ''}`;
    let destination = secret.destination!;
    let headers: Record<string, string> | undefined;
    let payload: unknown;
    if (channel.type === 'telegram') {
      destination = `https://api.telegram.org/bot${secret.token}/sendMessage`;
      payload = { chat_id: secret.chatId, text };
    } else if (channel.type === 'discord') {
      payload = { content: text.slice(0, 2000), allowed_mentions: { parse: [] } };
    } else if (channel.type === 'ntfy') {
      // ntfy's JSON publishing: the topic is the path of the address, the request goes to the server root.
      const url = new URL(secret.destination!);
      const topic = decodeURIComponent(url.pathname.replaceAll(/^\/+|\/+$/g, ''));
      destination = `${url.origin}/`;
      payload = {
        topic,
        title: event.service.name,
        message: `${message}${channel.include_url && serviceUrl ? `\n${serviceUrl}` : ''}`,
        priority: event.event === 'down' ? 4 : 3,
        tags: [event.event === 'down' ? 'rotating_light' : 'white_check_mark'],
      };
      if (secret.token) headers = { authorization: `Bearer ${secret.token}` };
    } else {
      payload = {
        ...event,
        service: { ...event.service, ...(channel.include_url ? { url: serviceUrl } : {}) },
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
        jsonBody: JSON.stringify(payload),
        ...(headers ? { headers } : {}),
      },
    );
    if (response.status < 200 || response.status >= 300) throw new Error(`HTTP ${response.status}`);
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
          errorCode: (error as { code?: unknown } | null)?.code,
          errorMessage: error instanceof Error ? error.message : String(error),
        },
        'notification delivery failed',
      );
      db.prepare(
        'UPDATE notification_channels SET last_error=?,failures=failures+1 WHERE id=?',
      ).run(message, channel.id);
      return message;
    }
  }

  async function deliverJob(job: Job, tries = 0): Promise<void> {
    if (stopped || tries >= maxAttempts) return;
    const channel = row(job.channelId);
    if (!channel || !channel.enabled) return;
    const failed = await attempt(channel, job.event, job.url);
    if (!failed || tries + 1 >= maxAttempts || stopped) return;
    await sleep(retryBaseDelayMs * 2 ** tries, stopController.signal);
    return deliverJob(job, tries + 1);
  }

  async function drainNext(entry: ChannelQueue): Promise<void> {
    if (stopped || entry.jobs.length === 0) return;
    await deliverJob(entry.jobs.shift()!);
    return drainNext(entry);
  }

  async function drain(channelId: number, entry: ChannelQueue) {
    if (entry.working || stopped) return;
    entry.working = true;
    try {
      await drainNext(entry);
    } catch (error) {
      // A storage or delivery failure never propagates to the monitor.
      log.error(
        { err: error, channel: channelId },
        'notification queue stopped on an unexpected error',
      );
    } finally {
      entry.working = false;
      entry.pending = undefined;
      if (entry.jobs.length === 0) queues.delete(channelId);
    }
  }

  function publish(
    events: NotificationEvent[],
    services: (Omit<Service, 'url'> & { url: string | null })[],
  ) {
    if (stopped) return;
    const channels = db
      .prepare('SELECT id FROM notification_channels WHERE enabled=1 ORDER BY id')
      .all() as { id: number }[];
    for (const event of events)
      for (const channel of channels) {
        const entry = queueFor(channel.id);
        if (entry.jobs.length >= maxQueue) {
          log.warn({ channel: channel.id }, 'notification queue full; event dropped');
          db.prepare(
            "UPDATE notification_channels SET last_error='Queue full',failures=failures+1 WHERE id=?",
          ).run(channel.id);
          continue;
        }
        entry.jobs.push({
          channelId: channel.id,
          event,
          url: services.find((service) => service.id === event.service.id)?.url ?? '',
        });
      }
    for (const channel of channels) {
      const entry = queues.get(channel.id);
      if (entry && !entry.working && entry.jobs.length > 0)
        entry.pending = drain(channel.id, entry);
    }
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
    stopController.abort();
    const active: Promise<void>[] = [];
    for (const entry of queues.values()) {
      entry.jobs.length = 0;
      if (entry.pending) active.push(entry.pending);
    }
    await Promise.all(active);
    queues.clear();
  }

  return { publish, test, stop };
}
