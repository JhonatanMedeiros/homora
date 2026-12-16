import { afterEach, expect, it, vi } from 'vitest';
import * as network from '../../../core/network/network-request.js';
import { createNotificationDelivery } from './notification-delivery.js';
import {
  service,
  downEvent,
  setup,
  makeAbortAwareSleep,
  noopSleep,
} from './notification-delivery-fixtures.js';

afterEach(() => vi.restoreAllMocks());

function mockSlowFast(gate: Promise<void>, onFast: () => void, onSlow?: () => void) {
  return vi.spyOn(network, 'getAuthorizedResponse').mockImplementation(async (destination) => {
    if (destination.includes('/slow')) {
      await gate;
      onSlow?.();
      return { status: 200, body: '' };
    }
    onFast();
    return { status: 200, body: '' };
  });
}

it('retries failing deliveries with exponential backoff and stops retrying once a retry succeeds', async () => {
  const { db, channels, saveWebhook, cleanup } = setup();
  const delays: number[] = [];
  const sleep = vi.fn<(ms: number) => Promise<void>>((ms) => {
    delays.push(ms);
    return Promise.resolve();
  });
  const send = vi
    .spyOn(network, 'getAuthorizedResponse')
    .mockResolvedValueOnce({ status: 503, body: '' })
    .mockResolvedValueOnce({ status: 503, body: '' })
    .mockResolvedValueOnce({ status: 503, body: '' })
    .mockResolvedValueOnce({ status: 503, body: '' })
    .mockResolvedValueOnce({ status: 200, body: '' })
    .mockResolvedValueOnce({ status: 502, body: '' })
    .mockResolvedValueOnce({ status: 200, body: '' });
  const delivery = createNotificationDelivery(db, channels, undefined, undefined, {
    retryBaseDelayMs: 5,
    random: () => 0.5,
    sleep,
  });
  try {
    const channel = saveWebhook('Hook', 'https://hooks.example/a');
    delivery.publish([downEvent()], [service]);
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(5));
    expect(delays).toEqual([5, 10, 20, 40]);
    expect(channels.row(channel.id)).toMatchObject({ failures: 0, last_error: null });

    delays.length = 0;
    delivery.publish([downEvent('2026-01-01T00:05:00.000Z')], [service]);
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(7));
    expect(delays).toEqual([5]);
    expect(channels.row(channel.id)).toMatchObject({ failures: 0, last_error: null });
  } finally {
    await delivery.stop();
    cleanup();
  }
});

it('isolates per-channel queues so a blocked channel does not head-of-line block other channels', async () => {
  const { db, channels, saveWebhook, cleanup } = setup();
  let releaseSlow!: () => void;
  const slowGate = new Promise<void>((resolve) => {
    releaseSlow = resolve;
  });
  const delivered: string[] = [];
  mockSlowFast(
    slowGate,
    () => delivered.push('fast'),
    () => delivered.push('slow'),
  );
  const delivery = createNotificationDelivery(db, channels, undefined, undefined, {
    sleep: noopSleep,
  });
  try {
    saveWebhook('Slow', 'https://hooks.example/slow');
    saveWebhook('Fast', 'https://hooks.example/fast');
    delivery.publish([downEvent()], [service]);
    await vi.waitFor(() => expect(delivered).toEqual(['fast']));
    releaseSlow();
    await vi.waitFor(() => expect(delivered).toEqual(['fast', 'slow']));
  } finally {
    releaseSlow();
    await delivery.stop();
    cleanup();
  }
});

it('persists a blocked channel backlog while another channel continues', async () => {
  const { db, channels, saveWebhook, cleanup } = setup();
  let releaseSlow!: () => void;
  const slowGate = new Promise<void>((resolve) => {
    releaseSlow = resolve;
  });
  let fastCount = 0;
  mockSlowFast(slowGate, () => {
    fastCount++;
  });
  const delivery = createNotificationDelivery(db, channels, undefined, undefined, {
    sleep: noopSleep,
  });
  try {
    const slow = saveWebhook('Slow', 'https://hooks.example/slow');
    const fast = saveWebhook('Fast', 'https://hooks.example/fast');
    const events = Array.from({ length: 105 }, (_, index) =>
      downEvent(new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString()),
    );
    delivery.publish(events, [service]);
    expect(
      db
        .prepare('SELECT COUNT(*) AS count FROM alert_delivery_jobs WHERE channel_id=?')
        .get(slow.id),
    ).toEqual({ count: 105 });
    await vi.waitFor(() => expect(fastCount).toBe(105));
    expect(channels.row(fast.id)).toMatchObject({ failures: 0, last_error: null });
  } finally {
    releaseSlow();
    await delivery.stop();
    cleanup();
  }
});

it('aborts pending backoff sleeps immediately on stop()', async () => {
  const { db, channels, saveWebhook, cleanup } = setup();
  let sleepEntered = false;
  let sawAbort = false;
  const send = vi
    .spyOn(network, 'getAuthorizedResponse')
    .mockResolvedValue({ status: 503, body: '' });
  const delivery = createNotificationDelivery(db, channels, undefined, undefined, {
    retryBaseDelayMs: 60_000,
    sleep: makeAbortAwareSleep(
      () => {
        sleepEntered = true;
      },
      () => {
        sawAbort = true;
      },
    ),
  });
  try {
    saveWebhook('Hook', 'https://hooks.example/a');
    delivery.publish([downEvent()], [service]);
    await vi.waitFor(() => expect(sleepEntered).toBe(true));
    await delivery.stop();
    expect(sawAbort).toBe(true);
    expect(send).toHaveBeenCalledTimes(1);
  } finally {
    cleanup();
  }
});

it('routes a service event only to the enabled channels in the first matching group rule', async () => {
  const { db, channels, saveWebhook, cleanup } = setup();
  db.exec(`
    INSERT INTO service_groups(id,name,position) VALUES(3,'Home',0);
    INSERT INTO monitors(id,name) VALUES(1,'Example');
    INSERT INTO services(id,url,category,description) VALUES(1,'https://service.example','Home','');
    INSERT INTO alert_routing_rules(priority,enabled,selector,action)
      VALUES(1,1,'{"groupIds":[3],"eventTypes":["down"],"severities":["critical"]}',
        '{"kind":"deliver","channelIds":[2]}');
  `);
  saveWebhook('First', 'https://hooks.example/first');
  saveWebhook('Second', 'https://hooks.example/second');
  const send = vi
    .spyOn(network, 'getAuthorizedResponse')
    .mockResolvedValue({ status: 200, body: '' });
  const delivery = createNotificationDelivery(db, channels);
  try {
    delivery.publish([downEvent()], [service]);
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(send.mock.calls[0][0]).toBe('https://hooks.example/second');
  } finally {
    await delivery.stop();
    cleanup();
  }
});

it('sends a capacity webhook with its stable event id and no service URL', async () => {
  const { db, channels, saveWebhook, cleanup } = setup();
  const send = vi
    .spyOn(network, 'getAuthorizedResponse')
    .mockResolvedValue({ status: 200, body: '' });
  const delivery = createNotificationDelivery(db, channels);
  try {
    const channel = saveWebhook('Capacity', 'https://hooks.example/capacity');
    const result = await delivery.sendCapacity(channel.id, {
      event: 'capacity-critical',
      service: { id: 0, name: 'Disk' },
      at: '2026-12-06T12:00:00.000Z',
      capacity: {
        eventId: 'stable-event',
        incidentId: 'incident',
        metric: 'disk',
        value: 95,
        threshold: 90,
      },
    });
    expect(result).toBe('delivered');
    const body = send.mock.calls[0]?.[2]?.jsonBody;
    expect(JSON.parse(String(body))).toMatchObject({
      event: 'capacity-critical',
      capacity: { eventId: 'stable-event', value: 95, threshold: 90 },
    });
    expect(String(body)).not.toContain('https://hooks.example');
  } finally {
    await delivery.stop();
    cleanup();
  }
});
