import { createDatabase, getSqliteHandle } from '@homora/db';
import { expect, it } from 'vitest';
import { scheduleAlertFollowUps, reconcileAlertFollowUps } from './alert-follow-ups.js';
import { createAlertControlsStore } from '../controls/alert-controls-store.js';
import type { AlertRoutingRule } from '@homora/contracts';
import type { NotificationEvent } from '../notification-transitions.js';

const now = Date.parse('2026-12-07T12:00:00Z');
const event: NotificationEvent = {
  event: 'down',
  service: { id: 1, name: 'Probe' },
  status: 'unavailable',
  reason: 'no-response',
  httpStatus: null,
  latencyMs: null,
  at: '2026-12-07T12:00:00.000Z',
};
const context = { monitorId: 1, groupId: null, eventType: 'down', severity: 'critical' } as const;
const rule: AlertRoutingRule = {
  id: 1,
  priority: 1,
  enabled: true,
  selector: {},
  action: { kind: 'deliver', channelIds: [1] },
  followUps: [
    { kind: 'reminder', delayMs: 60_000, channelIds: [1], repeats: 2, repeatEveryMs: 60_000 },
  ],
};

function setup() {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  db.exec(`INSERT INTO monitors(id,name) VALUES(1,'Probe');
    INSERT INTO notification_channels(id,name,type,secret,created_at) VALUES(1,'Channel','webhook','sealed-placeholder','2026-01-01');
    INSERT INTO service_incidents(id,service_id,started_at,reason) VALUES(1,1,${now},'no-response');`);
  db.prepare(`INSERT INTO alert_decisions(id,event,event_type,severity,monitor_id,outcome,created_at)
    VALUES(1,?,'down','critical',1,'routed',?)`).run(JSON.stringify(event), now);
  scheduleAlertFollowUps(db, rule, 1, context, event, now);
  return { db, database };
}

it('keeps measurement and service incident identities separate when acknowledging a queued reminder', () => {
  const { db, database } = setup();
  try {
    db.prepare(
      "INSERT INTO measurement_incidents(id,started_at,reason,failing,measured,monitors) VALUES(1,?,'no-response',4,4,'[]')",
    ).run(now);
    const measurement: NotificationEvent = {
      ...event,
      service: { id: 0, name: 'Homora' },
      reason: 'measurement-unavailable',
      measurement: { incidentId: 1, monitors: 4 },
    };
    db.prepare(
      "INSERT INTO alert_decisions(id,event,event_type,severity,outcome,created_at) VALUES(2,?,'measurement-down','critical','routed',?)",
    ).run(JSON.stringify(measurement), now);
    scheduleAlertFollowUps(
      db,
      rule,
      2,
      { monitorId: null, groupId: null, eventType: 'measurement-down', severity: 'critical' },
      measurement,
      now,
    );
    reconcileAlertFollowUps(db, now + 60_000);
    const controls = createAlertControlsStore(db);
    expect(
      controls.acknowledgeMeasurement(
        1,
        { actor: 'user:synthetic', ipAddress: '127.0.0.1' },
        now + 61_000,
      ).result,
    ).toBe('ok');
    expect(db.prepare('SELECT ended_at FROM measurement_incidents WHERE id=1').get()).toEqual({
      ended_at: null,
    });
    expect(
      db.prepare('SELECT state FROM alert_follow_ups WHERE decision_id=2 AND occurrence=0').get(),
    ).toEqual({ state: 'cancelled' });
    expect(
      db.prepare('SELECT state FROM alert_follow_ups WHERE decision_id=1 AND occurrence=0').get(),
    ).toEqual({ state: 'queued' });
    expect(controls.acknowledgement(1)).toBeNull();
  } finally {
    database.close();
  }
});

it('after downtime schedules only the latest overdue reminder for each channel', () => {
  const { db, database } = setup();
  try {
    reconcileAlertFollowUps(db, now + 190_000);
    expect(
      db.prepare('SELECT occurrence,state FROM alert_follow_ups ORDER BY occurrence').all(),
    ).toEqual([
      { occurrence: 0, state: 'skipped' },
      { occurrence: 1, state: 'skipped' },
      { occurrence: 2, state: 'queued' },
    ]);
    const job = db.prepare('SELECT event,follow_up_id FROM alert_delivery_jobs').get();
    expect(JSON.parse(String(job?.event)).followUp).toEqual({
      kind: 'reminder',
      step: 0,
      occurrence: 2,
      incidentId: 1,
    });
    expect(job?.follow_up_id).toBe(3);
    reconcileAlertFollowUps(db, now + 200_000);
    expect(db.prepare('SELECT COUNT(*) AS n FROM alert_delivery_jobs').get()).toEqual({ n: 1 });
  } finally {
    database.close();
  }
});

it('does not queue a reminder for an acknowledged or resolved incident', () => {
  const { db, database } = setup();
  try {
    createAlertControlsStore(db).acknowledge(
      1,
      { actor: 'user:synthetic', ipAddress: '127.0.0.1' },
      now + 30_000,
    );
    reconcileAlertFollowUps(db, now + 60_000);
    expect(
      db.prepare('SELECT state,reason FROM alert_follow_ups WHERE occurrence=0').get(),
    ).toEqual({ state: 'cancelled', reason: 'Incident closed or acknowledged' });
    expect(db.prepare('SELECT COUNT(*) AS n FROM alert_delivery_jobs').get()).toEqual({ n: 0 });
    expect(
      db.prepare("SELECT COUNT(*) AS n FROM alert_follow_ups WHERE state='pending'").get(),
    ).toEqual({ n: 0 });
    expect(db.prepare('SELECT ended_at FROM service_incidents WHERE id=1').get()).toEqual({
      ended_at: null,
    });
  } finally {
    database.close();
  }
});

it('atomically cancels a queued reminder when the incident is acknowledged', () => {
  const { db, database } = setup();
  try {
    reconcileAlertFollowUps(db, now + 60_000);
    createAlertControlsStore(db).acknowledge(
      1,
      { actor: 'user:synthetic', ipAddress: '127.0.0.1' },
      now + 61_000,
    );
    expect(
      db.prepare('SELECT state,reason FROM alert_follow_ups WHERE occurrence=0').get(),
    ).toEqual({ state: 'cancelled', reason: 'Incident closed or acknowledged' });
    expect(db.prepare('SELECT state,last_error FROM alert_delivery_jobs').get()).toEqual({
      state: 'cancelled',
      last_error: 'Incident closed or acknowledged',
    });
    expect(
      db.prepare("SELECT COUNT(*) AS n FROM alert_follow_ups WHERE state='pending'").get(),
    ).toEqual({ n: 0 });
  } finally {
    database.close();
  }
});

it('defers a reminder for a silence and then for its notification window', () => {
  const { db, database } = setup();
  try {
    const schedule = {
      timeZone: 'UTC',
      windows: [{ day: 1, startMinute: 18 * 60, endMinute: 19 * 60 }],
    };
    db.prepare('UPDATE alert_follow_ups SET schedule=?').run(JSON.stringify(schedule));
    const controls = createAlertControlsStore(db);
    const writer = { actor: 'user:synthetic', ipAddress: '127.0.0.1' };
    const silence = controls.createSilence(
      { selector: { monitorIds: [1] }, reason: 'Investigating', durationMs: 120_000 },
      writer,
      now + 30_000,
    );
    reconcileAlertFollowUps(db, now + 60_000);
    expect(
      db.prepare('SELECT next_attempt_at AS at FROM alert_follow_ups WHERE occurrence=0').get(),
    ).toEqual({ at: now + 150_000 });
    controls.cancelSilence(silence.id, writer, now + 90_000);
    reconcileAlertFollowUps(db, now + 90_000);
    expect(
      db.prepare('SELECT next_attempt_at AS at FROM alert_follow_ups WHERE occurrence=0').get(),
    ).toEqual({ at: Date.parse('2026-12-07T18:00:00Z') });
    expect(db.prepare('SELECT COUNT(*) AS n FROM alert_delivery_jobs').get()).toEqual({ n: 0 });
  } finally {
    database.close();
  }
});

it('keeps a new incident eligible after an earlier incident was acknowledged', () => {
  const { db, database } = setup();
  try {
    createAlertControlsStore(db).acknowledge(
      1,
      { actor: 'user:synthetic', ipAddress: '127.0.0.1' },
      now + 10_000,
    );
    db.prepare('UPDATE service_incidents SET ended_at=? WHERE id=1').run(now + 20_000);
    db.prepare(
      "INSERT INTO service_incidents(id,service_id,started_at,reason) VALUES(2,1,?,'no-response')",
    ).run(now + 30_000);
    const later = { ...event, at: new Date(now + 30_000).toISOString() };
    db.prepare(
      "INSERT INTO alert_decisions(id,event,event_type,severity,monitor_id,outcome,created_at) VALUES(2,?,'down','critical',1,'routed',?)",
    ).run(JSON.stringify(later), now + 30_000);
    scheduleAlertFollowUps(db, rule, 2, context, later, now + 30_000);
    reconcileAlertFollowUps(db, now + 90_000);
    expect(
      db
        .prepare(
          'SELECT incident_id AS incidentId,state FROM alert_follow_ups WHERE decision_id=2 AND occurrence=0',
        )
        .get(),
    ).toEqual({ incidentId: 2, state: 'queued' });
  } finally {
    database.close();
  }
});

it('cancels a queued reminder on recovery before the worker claims it', async () => {
  const { createAlertDeliveryStore } = await import('../delivery/alert-delivery-store.js');
  const { db, database } = setup();
  try {
    reconcileAlertFollowUps(db, now + 60_000);
    db.prepare('UPDATE service_incidents SET ended_at=? WHERE id=1').run(now + 61_000);
    expect(createAlertDeliveryStore(db).claim(now + 62_000, 60_000)).toBeUndefined();
    expect(db.prepare('SELECT state,last_error FROM alert_delivery_jobs').get()).toEqual({
      state: 'cancelled',
      last_error: 'Incident closed or acknowledged',
    });
  } finally {
    database.close();
  }
});

it('does not attach a previously bound reminder to a replacement incident', () => {
  const { db, database } = setup();
  try {
    reconcileAlertFollowUps(db, now + 60_000);
    db.prepare('DELETE FROM alert_delivery_jobs').run();
    db.prepare(
      "UPDATE alert_follow_ups SET state='pending',next_attempt_at=? WHERE occurrence=0",
    ).run(now + 61_000);
    db.prepare('DELETE FROM service_incidents WHERE id=1').run();
    db.prepare(
      "INSERT INTO service_incidents(id,service_id,started_at,reason) VALUES(2,1,?,'no-response')",
    ).run(now + 30_000);
    reconcileAlertFollowUps(db, now + 61_000);
    expect(
      db
        .prepare('SELECT incident_id AS incidentId,state FROM alert_follow_ups WHERE occurrence=0')
        .get(),
    ).toEqual({ incidentId: 1, state: 'cancelled' });
    expect(db.prepare('SELECT COUNT(*) AS n FROM alert_delivery_jobs').get()).toEqual({ n: 0 });
  } finally {
    database.close();
  }
});

it('cancels future work inside the measured incident recovery transaction', async () => {
  const { createIncidentStore } = await import('../../monitoring/index.js');
  const { cancelIncidentFollowUps } = await import('./alert-follow-up-cancel.js');
  const { db, database } = setup();
  try {
    const incidentStore = createIncidentStore(db, (transition) => {
      expect(transition.kind).toBe('up');
      cancelIncidentFollowUps(db, transition.incidentId, transition.confirmedAt);
    });
    const monitor = {
      id: 1,
      name: 'Probe',
      category: 'Home',
      url: 'https://service.example',
      description: '',
    };
    incidentStore.observe([monitor], {
      1: {
        status: 'available',
        reason: 'responding',
        httpStatus: null,
        latencyMs: null,
        lastAttempt: new Date(now + 30_000).toISOString(),
      },
    });
    expect(
      db.prepare('SELECT ended_at AS endedAt FROM service_incidents WHERE id=1').get(),
    ).toEqual({ endedAt: now + 30_000 });
    expect(
      db.prepare("SELECT COUNT(*) AS n FROM alert_follow_ups WHERE state='cancelled'").get(),
    ).toEqual({ n: 3 });
  } finally {
    database.close();
  }
});
