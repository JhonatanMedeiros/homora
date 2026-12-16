import { expect, it } from 'vitest';
import { createNotificationDelivery } from './transport/notification-delivery.js';
import { downEvent, setup } from './transport/notification-delivery-fixtures.js';

it('records a producer transition once even after its decision history is removed', async () => {
  const { db, channels, cleanup } = setup();
  const delivery = createNotificationDelivery(db, channels);
  try {
    const event = downEvent();
    delivery.publish([event, event], []);
    expect(db.prepare('SELECT COUNT(*) AS n FROM alert_decisions').get()).toEqual({ n: 1 });
    db.exec('DELETE FROM alert_decisions');
    delivery.publish([event], []);
    expect(db.prepare('SELECT COUNT(*) AS n FROM alert_decisions').get()).toEqual({ n: 0 });
    expect(db.prepare('SELECT COUNT(*) AS n FROM alert_source_events').get()).toEqual({ n: 1 });
  } finally {
    await delivery.stop();
    cleanup();
  }
});

it('rolls back the idempotency key when the source decision fails', async () => {
  const { db, channels, cleanup } = setup();
  const delivery = createNotificationDelivery(db, channels);
  try {
    db.exec(
      "CREATE TRIGGER fail_decision BEFORE INSERT ON alert_decisions BEGIN SELECT RAISE(ABORT,'synthetic failure'); END",
    );
    expect(() => delivery.publish([downEvent()], [])).toThrow('synthetic failure');
    expect(db.prepare('SELECT COUNT(*) AS n FROM alert_source_events').get()).toEqual({ n: 0 });
    db.exec('DROP TRIGGER fail_decision');
    delivery.publish([downEvent()], []);
    expect(db.prepare('SELECT COUNT(*) AS n FROM alert_decisions').get()).toEqual({ n: 1 });
  } finally {
    await delivery.stop();
    cleanup();
  }
});
