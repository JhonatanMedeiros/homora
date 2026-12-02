import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDatabase, getSqliteHandle } from '@homora/db';
import type { Service } from '@homora/shared';
import { afterEach, expect, it, vi } from 'vitest';
import * as network from '../network/network-request.js';
import { createVault } from '../vault.js';
import { createNotificationChannels } from './notification-channels.js';
import { createNotificationDelivery } from './notification-delivery.js';
import type { NotificationEvent } from './notification-transitions.js';

const service = {
  id: 1,
  name: 'Example',
  category: 'Home',
  url: 'https://service.example',
  description: '',
} as Service;

const downEvent = (at = '2026-01-01T00:00:00.000Z'): NotificationEvent => ({
  event: 'down',
  service: { id: service.id, name: service.name, category: service.category },
  status: 'unavailable',
  reason: 'no-response',
  httpStatus: null,
  latencyMs: null,
  at,
});

afterEach(() => vi.restoreAllMocks());

function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'homora-notif-delivery-'));
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  const channels = createNotificationChannels(db, createVault(join(dir, 'db.sqlite')));
  const cleanup = () => {
    database.close();
    rmSync(dir, { recursive: true, force: true });
  };
  return { db, channels, cleanup };
}

it('retries failing deliveries with exponential backoff and stops retrying once a retry succeeds', async () => {
  const { db, channels, cleanup } = setup();
  const delays: number[] = [];
  const sleep = vi.fn(async (ms: number) => {
    delays.push(ms);
  });
  const send = vi
    .spyOn(network, 'getAuthorizedResponse')
    .mockResolvedValueOnce({ status: 503, body: '' })
    .mockResolvedValueOnce({ status: 503, body: '' })
    .mockResolvedValueOnce({ status: 503, body: '' })
    .mockResolvedValueOnce({ status: 502, body: '' })
    .mockResolvedValueOnce({ status: 200, body: '' });

  const delivery = createNotificationDelivery(db, channels, undefined, {
    retryBaseDelayMs: 250,
    sleep,
  });
  try {
    const channel = channels.save({
      name: 'Hook',
      type: 'webhook',
      enabled: true,
      allowPrivate: false,
      includeUrl: false,
      destination: 'https://hooks.example/a',
    })!;

    // First job fails all 3 attempts: 2 backoff sleeps (250ms, 500ms).
    delivery.publish([downEvent()], [service]);
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(3));
    expect(delays).toEqual([250, 500]);
    expect(channels.row(channel.id)).toMatchObject({ failures: 3, last_error: 'HTTP 503' });

    // Second job fails once, sleeps 250ms, then succeeds on attempt 2.
    delays.length = 0;
    delivery.publish([downEvent('2026-01-01T00:05:00.000Z')], [service]);
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(5));
    expect(delays).toEqual([250]);
    expect(channels.row(channel.id)).toMatchObject({ failures: 0, last_error: null });
  } finally {
    await delivery.stop();
    cleanup();
  }
});

it('isolates per-channel queues so a blocked channel does not head-of-line block other channels', async () => {
  const { db, channels, cleanup } = setup();
  let releaseSlow!: () => void;
  const slowGate = new Promise<void>((resolve) => {
    releaseSlow = resolve;
  });
  const delivered: string[] = [];

  vi.spyOn(network, 'getAuthorizedResponse').mockImplementation(async (destination) => {
    if (destination.includes('/slow')) {
      await slowGate;
      delivered.push('slow');
      return { status: 200, body: '' };
    }
    delivered.push('fast');
    return { status: 200, body: '' };
  });

  const delivery = createNotificationDelivery(db, channels, undefined, {
    sleep: async () => {},
  });
  try {
    channels.save({
      name: 'Slow',
      type: 'webhook',
      enabled: true,
      allowPrivate: false,
      includeUrl: false,
      destination: 'https://hooks.example/slow',
    });
    channels.save({
      name: 'Fast',
      type: 'webhook',
      enabled: true,
      allowPrivate: false,
      includeUrl: false,
      destination: 'https://hooks.example/fast',
    });

    delivery.publish([downEvent()], [service]);
    // Fast channel completes even while the slow channel is still blocked in-flight.
    await vi.waitFor(() => expect(delivered).toEqual(['fast']));

    releaseSlow();
    await vi.waitFor(() => expect(delivered).toEqual(['fast', 'slow']));
  } finally {
    releaseSlow();
    await delivery.stop();
    cleanup();
  }
});

it('enforces max queue bounds per channel without dropping events for other channels', async () => {
  const { db, channels, cleanup } = setup();
  let releaseSlow!: () => void;
  const slowGate = new Promise<void>((resolve) => {
    releaseSlow = resolve;
  });
  let fastCount = 0;

  vi.spyOn(network, 'getAuthorizedResponse').mockImplementation(async (destination) => {
    if (destination.includes('/slow')) {
      await slowGate;
      return { status: 200, body: '' };
    }
    fastCount++;
    return { status: 200, body: '' };
  });

  const delivery = createNotificationDelivery(db, channels, undefined, {
    sleep: async () => {},
  });
  try {
    const slow = channels.save({
      name: 'Slow',
      type: 'webhook',
      enabled: true,
      allowPrivate: false,
      includeUrl: false,
      destination: 'https://hooks.example/slow',
    })!;
    const fast = channels.save({
      name: 'Fast',
      type: 'webhook',
      enabled: true,
      allowPrivate: false,
      includeUrl: false,
      destination: 'https://hooks.example/fast',
    })!;

    // Flood 105 events while the slow channel is stalled on the first request.
    const events = Array.from({ length: 105 }, (_, index) =>
      downEvent(new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString()),
    );
    delivery.publish(events, [service]);

    // Slow channel hits the 100-item per-channel bound and records dropped events.
    expect(channels.row(slow.id)).toMatchObject({ last_error: 'Queue full' });
    expect(channels.row(slow.id)!.failures).toBeGreaterThanOrEqual(4);

    // Fast channel drains its own 100 queued events without being blocked by the slow channel.
    await vi.waitFor(() => expect(fastCount).toBe(100));
    expect(channels.row(fast.id)).toMatchObject({ failures: 0, last_error: null });
  } finally {
    releaseSlow();
    await delivery.stop();
    cleanup();
  }
});

it('aborts pending backoff sleeps immediately on stop()', async () => {
  const { db, channels, cleanup } = setup();
  let sleepEntered = false;
  let sawAbort = false;
  const send = vi
    .spyOn(network, 'getAuthorizedResponse')
    .mockResolvedValue({ status: 503, body: '' });

  const delivery = createNotificationDelivery(db, channels, undefined, {
    retryBaseDelayMs: 60_000,
    sleep: (_ms, signal) =>
      new Promise<void>((resolve) => {
        sleepEntered = true;
        if (signal.aborted) {
          sawAbort = true;
          resolve();
          return;
        }
        signal.addEventListener(
          'abort',
          () => {
            sawAbort = true;
            resolve();
          },
          { once: true },
        );
      }),
  });
  try {
    channels.save({
      name: 'Hook',
      type: 'webhook',
      enabled: true,
      allowPrivate: false,
      includeUrl: false,
      destination: 'https://hooks.example/a',
    });

    delivery.publish([downEvent()], [service]);
    await vi.waitFor(() => expect(sleepEntered).toBe(true));

    await delivery.stop();
    expect(sawAbort).toBe(true);
    expect(send).toHaveBeenCalledTimes(1);
  } finally {
    cleanup();
  }
});
