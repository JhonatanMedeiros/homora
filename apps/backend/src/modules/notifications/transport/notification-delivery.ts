import type { DatabaseSync } from 'node:sqlite';
import type { createSmtpSettings } from '../smtp/index.js';
import type { NotificationEvent } from '../notification-transitions.js';
import { createCapacitySender } from '../capacity-delivery.js';

import type { NotificationChannel } from '../channels/index.js';
import { noopLog, type Log } from '../../../core/logger.js';
import { enqueueAlertEvents } from '../alert-enqueue.js';
import { deliverAlertJob } from './alert-job-handler.js';
import {
  createNotificationTransport,
  type NotificationCredentials,
} from './notification-transport.js';
import { nextSilenceReconciliation, reconcileSilencedAlerts } from '../alert-silence-reconcile.js';
import { nextAlertFollowUp, reconcileAlertFollowUps } from '../alert-follow-ups.js';
import {
  createAlertDeliveryStore,
  readAlertRestorePause,
  DEFAULT_ALERT_RETENTION,
  pruneAlertDeliveryHistory,
  type AlertRetentionPolicy,
  type DeliveryJob,
} from '../delivery/index.js';

export type NotificationDeliveryOptions = {
  retention?: AlertRetentionPolicy;
  /** Base delay in ms before the first retry (doubles on each retry). */
  retryBaseDelayMs?: number;
  /** Injectable sleep for fast deterministic tests. */
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>;
  random?: () => number;
};

const defaultRetryBaseDelayMs = 150;
export { DEFAULT_ALERT_RETENTION } from '../delivery/index.js';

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
  smtp?: ReturnType<typeof createSmtpSettings>,
  options: NotificationDeliveryOptions = {},
) {
  const retryBaseDelayMs = options.retryBaseDelayMs ?? defaultRetryBaseDelayMs;
  const sleep = options.sleep ?? defaultSleep;
  const random = options.random ?? Math.random;
  let stopped = false;
  const stopController = new AbortController();
  const jobs = createAlertDeliveryStore(db);
  const active = new Set<Promise<void>>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let nextRetentionAt = 0;

  const attempt = createNotificationTransport({ db, log, smtp, credentials });

  async function deliverJob(job: DeliveryJob) {
    const delay = await deliverAlertJob(
      { db, jobs, row, credentials, attempt, retryBaseDelayMs, random },
      job,
    );
    if (delay !== undefined && !stopped)
      void sleep(delay, stopController.signal).then(kick, () => {});
  }

  function nextDelay() {
    const nextJob = jobs.nextWake();
    const nextSilence = nextSilenceReconciliation(db);
    const nextFollowUp = nextAlertFollowUp(db);
    const now = Date.now();
    const jobDelay =
      nextJob === undefined || (active.size >= 8 && nextJob <= now)
        ? Infinity
        : Math.max(1, Math.min(100, nextJob - now));
    const silenceDelay = nextSilence === undefined ? Infinity : Math.max(1000, nextSilence - now);
    const followUpDelay = nextFollowUp === undefined ? Infinity : Math.max(1, nextFollowUp - now);
    return Math.min(jobDelay, silenceDelay, followUpDelay, Math.max(1000, nextRetentionAt - now));
  }

  function kick() {
    if (stopped) return;
    if (timer) clearTimeout(timer);
    timer = undefined;
    try {
      if (readAlertRestorePause(db)) {
        timer = setTimeout(kick, 5000);
        timer.unref();
        return;
      }
      if (Date.now() >= nextRetentionAt) {
        pruneAlertDeliveryHistory(db, Date.now(), options.retention ?? DEFAULT_ALERT_RETENTION);
        nextRetentionAt = Date.now() + 60_000;
      }
      reconcileSilencedAlerts(db, Date.now());
      reconcileAlertFollowUps(db, Date.now());
      while (active.size < 8) {
        const job = jobs.claim(Date.now(), 60_000);
        if (!job) break;
        const pending = deliverJob(job)
          .catch(() =>
            log.error({ channel: job.channelId }, 'notification job failed unexpectedly'),
          )
          .finally(() => {
            active.delete(pending);
            kick();
          });
        active.add(pending);
      }
      const delay = nextDelay();
      if (Number.isFinite(delay)) {
        timer = setTimeout(kick, delay);
        timer.unref();
      }
    } catch {
      log.error('could not claim notification jobs');
      timer = setTimeout(kick, 5000);
      timer.unref();
    }
  }

  function enqueue(events: NotificationEvent[]) {
    if (!stopped) enqueueAlertEvents(db, events, Date.now());
  }

  function publish(
    events: NotificationEvent[],
    _services: readonly { id: number; url: string | null }[],
  ) {
    db.exec('BEGIN IMMEDIATE');
    try {
      enqueue(events);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
    kick();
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
    const job = jobs.startTest(id, event, Date.now());
    return attempt(channel, event, '').then((error) => {
      jobs.finish(job, Date.now(), error ? 'failed' : 'accepted', error?.message ?? null);
      return error?.message ?? null;
    });
  }

  async function stop() {
    stopped = true;
    stopController.abort();
    if (timer) clearTimeout(timer);
    await Promise.all(active);
  }

  queueMicrotask(kick);
  const sendCapacity = createCapacitySender(
    () => stopped,
    row,
    async (channel, event, url) => (await attempt(channel, event, url))?.message ?? null,
    () => readAlertRestorePause(db) !== null,
  );
  return { publish, enqueue, kick, test, stop, sendCapacity };
}
