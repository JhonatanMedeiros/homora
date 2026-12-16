import { createDatabase, getSqliteHandle } from '@homora/db';
import { expect, it } from 'vitest';
import { createAlertRoutingStore } from './alert-routing-store.js';

it('simulates routing without publishing an event or a delivery', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  try {
    db.exec("INSERT INTO monitors(id,name) VALUES(1,'Synthetic probe')");
    const store = createAlertRoutingStore(db);
    expect(
      store.simulate({ monitorId: 1, groupId: null, eventType: 'down', severity: 'critical' }),
    ).toEqual({ ruleId: null, channelIds: [], discarded: false });
    expect(db.prepare('SELECT COUNT(*) AS n FROM alert_decisions').get()).toEqual({ n: 0 });
    expect(db.prepare('SELECT COUNT(*) AS n FROM alert_delivery_jobs').get()).toEqual({ n: 0 });
  } finally {
    database.close();
  }
});

it('rolls back a rule write when its audit record cannot be saved', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  try {
    db.exec(
      "CREATE TRIGGER deny_rule_audit BEFORE INSERT ON audit_events BEGIN SELECT RAISE(ABORT, 'synthetic failure'); END",
    );
    const store = createAlertRoutingStore(db);
    expect(() =>
      store.save(
        { priority: 1, enabled: true, selector: {}, action: { kind: 'discard' } },
        undefined,
        undefined,
        { actor: 'user:synthetic', ipAddress: '127.0.0.1', at: 100 },
      ),
    ).toThrow('synthetic failure');
    expect(store.list()).toEqual([]);
  } finally {
    database.close();
  }
});

it('persists ordered rules and rejects missing references without changing them', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  try {
    db.exec(`
      INSERT INTO monitors(id,name) VALUES(1,'Probe');
      INSERT INTO notification_channels(id,name,type,secret,created_at)
        VALUES(2,'Channel','webhook','sealed-placeholder','2026-01-01');
    `);
    const store = createAlertRoutingStore(db);
    const rule = store.save({
      priority: 10,
      enabled: true,
      selector: { monitorIds: [1], eventTypes: ['down'] },
      action: { kind: 'deliver', channelIds: [2] },
    });
    expect(rule).toEqual({
      id: 1,
      priority: 10,
      enabled: true,
      selector: { monitorIds: [1], eventTypes: ['down'] },
      action: { kind: 'deliver', channelIds: [2] },
    });
    expect(() =>
      store.save(
        {
          priority: 10,
          enabled: true,
          selector: { monitorIds: [99] },
          action: { kind: 'discard' },
        },
        1,
      ),
    ).toThrow('Missing reference');
    expect(store.list()).toEqual([rule]);
    expect(JSON.stringify(store.list())).not.toContain('sealed-placeholder');
    expect(store.remove(1, rule!)).toBe(true);
    expect(store.list()).toEqual([]);
  } finally {
    database.close();
  }
});

it('persists a weekly schedule with the rule and rejects an invalid timezone', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  try {
    const store = createAlertRoutingStore(db);
    const input = {
      priority: 1,
      enabled: true,
      selector: {},
      action: { kind: 'discard' },
      schedule: {
        timeZone: 'America/Sao_Paulo',
        windows: [{ day: 1, startMinute: 540, endMinute: 1020 }],
      },
    };
    const saved = store.save(input);
    expect(store.list()).toEqual([saved]);
    expect(saved).toMatchObject({ schedule: input.schedule });
    expect(() =>
      store.save({
        ...input,
        priority: 2,
        schedule: { ...input.schedule, timeZone: 'Invalid/Zone' },
      }),
    ).toThrow('Invalid input');
  } finally {
    database.close();
  }
});
