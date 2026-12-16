import { createDatabase, getSqliteHandle } from '@homora/db';
import { expect, it } from 'vitest';
import { createAlertDeliveryStore } from './alert-delivery-store.js';
import type { NotificationEvent } from '../notification-transitions.js';

const event: NotificationEvent = {
  event: 'down',
  service: { id: 1, name: 'Probe' },
  status: 'unavailable',
  reason: 'no-response',
  httpStatus: null,
  latencyMs: null,
  at: '2026-01-01T00:00:00.000Z',
};

it('persists work, serializes a channel and records an uncertain expired lease', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  const store = createAlertDeliveryStore(db);
  try {
    store.enqueue(4, event, 100);
    store.enqueue(4, { ...event, event: 'up', status: 'available', reason: 'responding' }, 100);
    store.enqueue(5, event, 100);
    const first = store.claim(100, 50)!;
    const other = store.claim(100, 50)!;
    expect([first.channelId, other.channelId]).toEqual([4, 5]);
    expect(store.claim(120, 50)).toBeUndefined();
    expect(store.finish(other, 120, 'accepted', null)).toBe(true);
    const recovered = store.claim(150, 50)!;
    expect(recovered.id).toBe(first.id);
    expect(recovered.attempts).toBe(2);
    expect(store.finish(first, 151, 'accepted', null)).toBe(false);
    expect(store.finish(recovered, 151, 'accepted', null)).toBe(true);
    expect(store.claim(152, 50)?.channelId).toBe(4);
    expect(
      db
        .prepare('SELECT result,error FROM alert_delivery_attempts WHERE job_id=? ORDER BY id')
        .all(first.id),
    ).toEqual([
      { result: 'uncertain', error: 'Delivery outcome unknown' },
      { result: 'accepted', error: null },
    ]);
  } finally {
    database.close();
  }
});

it('does not retry an expired delivery or an uncertain fifth attempt after restart', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  const store = createAlertDeliveryStore(db);
  try {
    store.enqueue(1, event, 100);
    store.enqueue(2, event, 100);
    db.prepare(
      'UPDATE alert_delivery_jobs SET attempts=1,first_attempt_at=100 WHERE channel_id=1',
    ).run();
    db.prepare(
      "UPDATE alert_delivery_jobs SET state='sending',attempts=5,first_attempt_at=100,lease_until=200,lease_token='old' WHERE channel_id=2",
    ).run();
    db.prepare(
      "INSERT INTO alert_delivery_attempts(job_id,attempted_at,result) VALUES(2,100,'sending')",
    ).run();
    expect(store.claim(100 + 24 * 60 * 60_000, 60_000)).toBeUndefined();
    expect(
      db.prepare('SELECT channel_id,state,last_error FROM alert_delivery_jobs ORDER BY id').all(),
    ).toEqual([
      { channel_id: 1, state: 'failed', last_error: 'Delivery expired' },
      { channel_id: 2, state: 'uncertain', last_error: 'Delivery outcome unknown' },
    ]);
    expect(db.prepare('SELECT result FROM alert_delivery_attempts').get()).toEqual({
      result: 'uncertain',
    });
  } finally {
    database.close();
  }
});

it('rejects new work when the durable queue reaches its limit without deleting pending jobs', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  try {
    db.prepare(`WITH RECURSIVE nums(n) AS (VALUES(1) UNION ALL SELECT n+1 FROM nums WHERE n<10000)
      INSERT INTO alert_delivery_jobs(channel_id,event,due_at,created_at)
      SELECT 1,?,100,100 FROM nums`).run(JSON.stringify(event));
    expect(() => createAlertDeliveryStore(db).enqueue(2, event, 101)).toThrow(
      'Notification queue full',
    );
    expect(
      db.prepare("SELECT COUNT(*) AS n FROM alert_delivery_jobs WHERE state='pending'").get(),
    ).toEqual({ n: 10_000 });
  } finally {
    database.close();
  }
});

it('does not expire a job waiting longer than a day for its first notification window', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  try {
    const store = createAlertDeliveryStore(db);
    const dueAt = 3 * 24 * 60 * 60_000;
    store.enqueue(1, event, 100, null, dueAt);
    expect(store.claim(dueAt - 1, 60_000)).toBeUndefined();
    expect(store.claim(dueAt, 60_000)).toMatchObject({
      channelId: 1,
      attempts: 1,
      firstAttemptAt: dueAt,
    });
  } finally {
    database.close();
  }
});
