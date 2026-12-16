import { createDatabase, getSqliteHandle } from '@homora/db';
import { expect, it } from 'vitest';
import { createAlertDeliveryStore } from './alert-delivery-store.js';
import { createAlertDeliveryHistory } from './alert-delivery-history.js';
import type { NotificationEvent } from '../notification-transitions.js';

const event: NotificationEvent = {
  event: 'reported',
  service: { id: 3, name: 'API' },
  status: null,
  reason: 'manual',
  httpStatus: null,
  latencyMs: null,
  at: '2026-01-01T00:00:00Z',
  phase: 'investigating',
  message: 'private incident note',
};

it('lists only safe delivery and attempt fields and paginates in descending order', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  try {
    db.prepare(
      "INSERT INTO notification_channels(id,name,type,secret,created_at) VALUES(1,'Channel','webhook','sealed-secret','2026-01-01')",
    ).run();
    const jobs = createAlertDeliveryStore(db);

    jobs.enqueue(1, event, 100);
    const test = jobs.startTest(
      1,
      {
        event: 'down',
        service: { id: 0, name: 'Homora test' },
        status: 'unavailable',
        reason: 'unchecked',
        httpStatus: null,
        latencyMs: null,
        at: '2026-01-01T00:00:00Z',
      },
      200,
    );
    jobs.finish(test, 210, 'failed', 'remote response included a secret');
    const history = createAlertDeliveryHistory(db);
    const first = history.list(1);
    expect(first.items).toMatchObject([
      { id: 2, kind: 'test', state: 'failed', lastError: 'Delivery failed' },
    ]);
    expect(first.nextBefore).toBe(2);
    expect(history.list(1, first.nextBefore!).items).toMatchObject([
      { id: 1, kind: 'event', eventType: 'reported' },
    ]);
    expect(history.attempts(2)).toMatchObject([{ result: 'failed', error: 'Delivery failed' }]);
    expect(history.attempts(999)).toBeNull();
    expect(JSON.stringify([history.list(10), history.attempts(2)])).not.toMatch(
      /sealed-secret|private incident note|remote response/u,
    );
  } finally {
    database.close();
  }
});
