import { createDatabase, getSqliteHandle } from '@homora/db';
import { expect, it } from 'vitest';
import { createAlertControlsStore } from './alert-controls-store.js';

const writer = { actor: 'user:synthetic', ipAddress: '127.0.0.1' };

it('paginates the complete silence history in descending order', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  try {
    const store = createAlertControlsStore(db);
    for (const reason of ['First', 'Second', 'Third'])
      store.createSilence({ selector: {}, reason, durationMs: 60_000 }, writer, 100);
    const first = store.silenceHistory(2);
    expect(first.items.map((item) => item.reason)).toEqual(['Third', 'Second']);
    expect(first.nextBefore).toBe(first.items[1].id);
    expect(store.silenceHistory(2, first.nextBefore!).items.map((item) => item.reason)).toEqual([
      'First',
    ]);
  } finally {
    database.close();
  }
});

it('acknowledges an open incident once without resolving it, and does not carry acknowledgement to another incident', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  try {
    db.exec(`INSERT INTO monitors(id,name) VALUES(1,'Probe');
      INSERT INTO service_incidents(id,service_id,started_at,reason,failed_checks) VALUES(1,1,100,'no-response',2);`);
    const controls = createAlertControlsStore(db);
    expect(controls.acknowledge(1, writer, 200)).toEqual({
      result: 'ok',
      acknowledgement: { incidentId: 1, actor: writer.actor, acknowledgedAt: 200 },
    });
    expect(controls.acknowledge(1, writer, 300)).toEqual({
      result: 'ok',
      acknowledgement: { incidentId: 1, actor: writer.actor, acknowledgedAt: 200 },
    });
    expect(db.prepare('SELECT ended_at FROM service_incidents WHERE id=1').get()).toEqual({
      ended_at: null,
    });
    expect(
      db
        .prepare("SELECT COUNT(*) AS n FROM audit_events WHERE action='alert-incident-acknowledge'")
        .get(),
    ).toEqual({ n: 1 });
    db.exec(
      "UPDATE service_incidents SET ended_at=400 WHERE id=1; INSERT INTO service_incidents(id,service_id,started_at,reason,failed_checks) VALUES(2,1,500,'no-response',1)",
    );
    expect(controls.acknowledgement(2)).toBeNull();
    expect(controls.acknowledge(3, writer, 600)).toEqual({ result: 'missing' });
    db.exec(
      "INSERT INTO service_incidents(id,service_id,started_at,ended_at,reason,failed_checks) VALUES(3,1,100,200,'no-response',1)",
    );
    expect(controls.acknowledge(3, writer, 600)).toEqual({ result: 'closed' });
  } finally {
    database.close();
  }
});

it('validates, audits and cancels a time-limited silence without changing monitoring or maintenance', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  try {
    db.exec("INSERT INTO monitors(id,name) VALUES(1,'Probe')");
    const controls = createAlertControlsStore(db);
    const silence = controls.createSilence(
      { selector: { monitorIds: [1] }, reason: 'Investigating', durationMs: 60_000 },
      writer,
      100,
    );
    expect(silence).toMatchObject({
      id: 1,
      reason: 'Investigating',
      startsAt: 100,
      endsAt: 60_100,
    });
    expect(controls.activeSilences(100)).toHaveLength(1);
    expect(controls.activeSilences(60_100)).toEqual([]);
    expect(() =>
      controls.createSilence(
        { selector: { monitorIds: [99] }, reason: 'Missing', durationMs: 60_000 },
        writer,
        100,
      ),
    ).toThrow('Missing reference');
    expect(controls.cancelSilence(1, writer, 200)).toBe(true);
    expect(controls.cancelSilence(1, writer, 300)).toBe(true);
    expect(controls.activeSilences(300)).toEqual([]);
    expect(db.prepare('SELECT COUNT(*) AS n FROM service_maintenance').get()).toEqual({ n: 0 });
    expect(db.prepare('SELECT action FROM audit_events ORDER BY id').all()).toEqual([
      { action: 'alert-silence-create' },
      { action: 'alert-silence-cancel' },
    ]);
  } finally {
    database.close();
  }
});
