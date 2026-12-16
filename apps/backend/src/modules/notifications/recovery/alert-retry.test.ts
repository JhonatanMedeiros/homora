import { createDatabase, getSqliteHandle } from '@homora/db';
import { expect, it } from 'vitest';
import { retryAlertDelivery } from './alert-retry.js';
import { retryIsCurrent } from '../state/alert-current-state.js';

const groupEvent = (id: number) => ({
  event: 'down',
  service: { id, name: `Probe ${id}` },
  status: 'unavailable',
  reason: 'no-response',
  httpStatus: null,
  latencyMs: null,
  at: '2026-01-01T00:00:00.000Z',
});

it('creates one audited retry for a current failure and rejects it after state changes', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  const writer = { actor: 'user:synthetic', ipAddress: '127.0.0.1' };
  try {
    const event = {
      event: 'down',
      service: { id: 1, name: 'Probe' },
      status: 'unavailable',
      reason: 'no-response',
      httpStatus: null,
      latencyMs: null,
      at: '2026-01-01T00:00:00.000Z',
    };
    db.exec(`INSERT INTO monitors(id,name) VALUES(1,'Probe');
      INSERT INTO notification_states(service_id,state) VALUES(1,'{"status":"unavailable"}');
      INSERT INTO notification_channels(id,name,type,secret,enabled,created_at) VALUES(1,'Channel','webhook','sealed',1,'2026-01-01');`);
    db.prepare(
      "INSERT INTO alert_decisions(id,event,event_type,severity,monitor_id,outcome,created_at) VALUES(1,?,'down','critical',1,'routed',100)",
    ).run(JSON.stringify(event));
    db.prepare(
      "INSERT INTO alert_delivery_jobs(id,channel_id,event,state,decision_id,due_at,created_at,finished_at) VALUES(1,1,?,'failed',1,100,100,200)",
    ).run(JSON.stringify(event));
    expect(retryAlertDelivery(db, 1, writer, 300)).toEqual({ status: 'queued', id: 2 });
    expect(retryAlertDelivery(db, 1, writer, 301)).toEqual({ status: 'ineligible' });
    expect(db.prepare('SELECT kind,state FROM alert_delivery_jobs WHERE id=2').get()).toEqual({
      kind: 'retry',
      state: 'pending',
    });
    expect(
      db
        .prepare("SELECT action,detail FROM audit_events WHERE action='alert-delivery-retry'")
        .get(),
    ).toEqual({ action: 'alert-delivery-retry', detail: '1' });
    db.prepare(
      'UPDATE notification_states SET state=\'{"status":"available"}\' WHERE service_id=1',
    ).run();
    expect(retryIsCurrent(db, 1, null)).toBe(false);
  } finally {
    database.close();
  }
});

it('refuses a grouped retry when any member has recovered', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  try {
    db.exec(`INSERT INTO monitors(id,name) VALUES(1,'One'),(2,'Two');
      INSERT INTO notification_states(service_id,state) VALUES(1,'{"status":"unavailable"}'),(2,'{"status":"available"}');
      INSERT INTO alert_groups(id,channel_id,rule_id,grouping_key,state,first_at,last_at,closes_at,count) VALUES(1,1,1,'group','closed',1,1,2,2);`);
    const insert = db.prepare(
      "INSERT INTO alert_decisions(id,event,event_type,severity,monitor_id,outcome,created_at) VALUES(?,?,'down','critical',?,'routed',1)",
    );
    insert.run(1, JSON.stringify(groupEvent(1)), 1);
    insert.run(2, JSON.stringify(groupEvent(2)), 2);
    db.exec(
      'INSERT INTO alert_group_members(group_id,decision_id,joined_at) VALUES(1,1,1),(1,2,1)',
    );
    expect(retryIsCurrent(db, 1, 1)).toBe(false);
    db.prepare(
      'UPDATE notification_states SET state=\'{"status":"unavailable"}\' WHERE service_id=2',
    ).run();
    expect(retryIsCurrent(db, 1, 1)).toBe(true);
  } finally {
    database.close();
  }
});

it('does not retry a follow-up after its measurement incident was acknowledged', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  try {
    const event = {
      event: 'down',
      service: { id: 0, name: 'Homora' },
      status: 'unavailable',
      reason: 'measurement-unavailable',
      httpStatus: null,
      latencyMs: null,
      at: '2026-01-01T00:00:00.000Z',
      measurement: { incidentId: 1, monitors: 4 },
      followUp: { kind: 'reminder', step: 0, occurrence: 0, incidentId: 1 },
    };
    db.exec(`INSERT INTO measurement_incidents(id,started_at,reason,failing,measured,monitors) VALUES(1,1,'no-response',4,4,'[]');
      INSERT INTO alert_measurement_acknowledgements(incident_id,actor,acknowledged_at) VALUES(1,'user:synthetic',2);
      INSERT INTO notification_channels(id,name,type,secret,enabled,created_at) VALUES(1,'Channel','webhook','sealed',1,'2026-01-01');`);
    db.prepare(
      "INSERT INTO alert_decisions(id,event,event_type,severity,outcome,created_at) VALUES(1,?,'measurement-down','critical','routed',1)",
    ).run(JSON.stringify(event));
    db.exec(
      "INSERT INTO alert_follow_ups(id,decision_id,measurement_incident_id,channel_id,step,occurrence,kind,deadline_at,next_attempt_at,state) VALUES(1,1,1,1,0,0,'reminder',1,1,'failed')",
    );
    db.prepare(
      "INSERT INTO alert_delivery_jobs(id,channel_id,event,state,decision_id,follow_up_id,due_at,created_at,finished_at) VALUES(1,1,?,'failed',1,1,1,1,2)",
    ).run(JSON.stringify(event));
    expect(
      retryAlertDelivery(db, 1, { actor: 'user:synthetic', ipAddress: '127.0.0.1' }, 3),
    ).toEqual({ status: 'ineligible' });
    expect(db.prepare('SELECT state FROM alert_follow_ups WHERE id=1').get()).toEqual({
      state: 'failed',
    });
  } finally {
    database.close();
  }
});
