import { afterEach, expect, it, vi } from 'vitest';
import * as network from '../../core/network/network-request.js';
import { createNotificationDelivery } from './transport/notification-delivery.js';
import {
  service,
  downEvent,
  setup,
  makeAbortAwareSleep,
} from './transport/notification-delivery-fixtures.js';

afterEach(() => vi.restoreAllMocks());

it('resumes a pending delivery from the database after a worker restart', async () => {
  const { db, channels, saveWebhook, cleanup } = setup();
  saveWebhook('Hook', 'https://hooks.example/restart');
  const send = vi
    .spyOn(network, 'getAuthorizedResponse')
    .mockResolvedValue({ status: 200, body: '' });
  const first = createNotificationDelivery(db, channels);
  await first.stop();
  const { createAlertDeliveryStore } = await import('./delivery/alert-delivery-store.js');
  createAlertDeliveryStore(db).enqueue(1, downEvent(), Date.now());
  const restarted = createNotificationDelivery(db, channels);
  try {
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(db.prepare('SELECT state FROM alert_delivery_jobs').get()).toEqual({
      state: 'accepted',
    });
    expect(db.prepare('SELECT result FROM alert_delivery_attempts').get()).toEqual({
      result: 'accepted',
    });
  } finally {
    await restarted.stop();
    cleanup();
  }
});

it('records a permanent HTTP failure without retrying', async () => {
  const { db, channels, saveWebhook, cleanup } = setup();
  saveWebhook('Hook', 'https://hooks.example/permanent');
  const send = vi
    .spyOn(network, 'getAuthorizedResponse')
    .mockResolvedValue({ status: 400, body: 'sensitive response' });
  const delivery = createNotificationDelivery(db, channels);
  try {
    delivery.publish([downEvent()], [service]);
    await vi.waitFor(() =>
      expect(db.prepare('SELECT state,last_error FROM alert_delivery_jobs').get()).toEqual({
        state: 'failed',
        last_error: 'HTTP 400',
      }),
    );
    expect(send).toHaveBeenCalledTimes(1);
    expect(db.prepare('SELECT result,error FROM alert_delivery_attempts').all()).toEqual([
      { result: 'failed', error: 'HTTP 400' },
    ]);
  } finally {
    await delivery.stop();
    cleanup();
  }
});

it('persists the bounded Retry-After deadline for a rate-limited delivery', async () => {
  const { db, channels, saveWebhook, cleanup } = setup();
  saveWebhook('Hook', 'https://hooks.example/rate');
  vi.spyOn(network, 'getAuthorizedResponse').mockResolvedValue({
    status: 429,
    body: '',
    retryAfterSeconds: 15,
  });
  let entered = false;
  const delivery = createNotificationDelivery(db, channels, undefined, undefined, {
    sleep: makeAbortAwareSleep(
      () => {
        entered = true;
      },
      () => {},
    ),
  });
  try {
    delivery.publish([downEvent()], [service]);
    await vi.waitFor(() => expect(entered).toBe(true));
    const row = db
      .prepare('SELECT state,due_at-created_at AS delay,last_error FROM alert_delivery_jobs')
      .get();
    expect(row).toMatchObject({ state: 'pending', last_error: 'HTTP 429' });
    expect(Number(row?.delay)).toBeGreaterThanOrEqual(15_000);
  } finally {
    await delivery.stop();
    cleanup();
  }
});

it('allows another channel to send while eight channels wait to retry', async () => {
  const { db, channels, saveWebhook, cleanup } = setup();
  const send = vi
    .spyOn(network, 'getAuthorizedResponse')
    .mockResolvedValue({ status: 503, body: '' });
  for (let i = 0; i < 8; i++) send.mockResolvedValueOnce({ status: 503, body: '' });
  send.mockResolvedValueOnce({ status: 200, body: '' });
  const delivery = createNotificationDelivery(db, channels, undefined, undefined, {
    retryBaseDelayMs: 60_000,
    sleep: makeAbortAwareSleep(
      () => {},
      () => {},
    ),
  });
  try {
    for (let i = 0; i < 8; i++) saveWebhook(`Failing ${i}`, `https://hooks.example/failing-${i}`);
    saveWebhook('Healthy', 'https://hooks.example/healthy');
    delivery.publish([downEvent()], [service]);
    await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(9));
    expect(
      db.prepare("SELECT COUNT(*) AS n FROM alert_delivery_jobs WHERE state='pending'").get(),
    ).toEqual({ n: 8 });
  } finally {
    await delivery.stop();
    cleanup();
  }
});

it('rechecks a newly created silence before retrying a pending delivery', async () => {
  const { createAlertControlsStore } = await import('./controls/alert-controls-store.js');
  const { db, channels, saveWebhook, cleanup } = setup();
  db.exec("INSERT INTO monitors(id,name) VALUES(1,'Probe')");
  saveWebhook('Hook', 'https://hooks.example/retry');
  const send = vi
    .spyOn(network, 'getAuthorizedResponse')
    .mockResolvedValue({ status: 503, body: '' });
  const delivery = createNotificationDelivery(db, channels, undefined, undefined, {
    retryBaseDelayMs: 60_000,
  });
  try {
    delivery.publish([downEvent()], [service]);
    await vi.waitFor(() =>
      expect(db.prepare('SELECT state FROM alert_delivery_jobs').get()).toEqual({
        state: 'pending',
      }),
    );
    createAlertControlsStore(db).createSilence(
      { selector: { monitorIds: [1] }, reason: 'Work', durationMs: 60_000 },
      { actor: 'user:synthetic', ipAddress: '127.0.0.1' },
      Date.now(),
    );
    db.prepare('UPDATE alert_delivery_jobs SET due_at=?').run(Date.now());
    delivery.kick();
    await vi.waitFor(() =>
      expect(db.prepare('SELECT state,last_error FROM alert_delivery_jobs').get()).toEqual({
        state: 'cancelled',
        last_error: 'Silenced before delivery',
      }),
    );
    expect(send).toHaveBeenCalledTimes(1);
  } finally {
    await delivery.stop();
    cleanup();
  }
});
