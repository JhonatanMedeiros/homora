import { createDatabase, getSqliteHandle } from '@homora/db';
import { expect, it } from 'vitest';
import { createAlertRoutingStore } from '../routing/alert-routing-store.js';
import { exportPortableAlerts } from './alert-transfer.js';
import { applyPortableAlerts, previewPortableAlerts } from './alert-transfer-import.js';

it('exports policies by name without internal IDs, channel destinations or credentials', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  try {
    db.exec(`INSERT INTO monitors(id,name) VALUES(11,'Router');
      INSERT INTO service_groups(id,name) VALUES(12,'Network');
      INSERT INTO notification_channels(id,name,type,secret,created_at) VALUES(13,'On call','webhook','synthetic-secret','2026-01-01');`);
    createAlertRoutingStore(db).save({
      priority: 2,
      enabled: true,
      selector: { monitorIds: [11], groupIds: [12], eventTypes: ['down'] },
      action: { kind: 'deliver', channelIds: [13] },
      followUps: [{ kind: 'reminder', delayMs: 60000, channelIds: [13], repeats: 0 }],
    });
    const output = exportPortableAlerts(db);
    expect(output).toMatchObject({
      version: 1,
      rules: [
        {
          selector: { monitors: ['Router'], groups: ['Network'], eventTypes: ['down'] },
          action: { kind: 'deliver', channels: ['On call'] },
          followUps: [{ channels: ['On call'] }],
        },
      ],
    });
    expect(JSON.stringify(output)).not.toMatch(
      /synthetic-secret|monitorIds|groupIds|channelIds|"id"/u,
    );
  } finally {
    database.close();
  }
});

it('refuses to export an ambiguous reference instead of silently changing its meaning', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  try {
    db.exec(`INSERT INTO monitors(id,name) VALUES(1,'Router'),(2,'Router');`);
    createAlertRoutingStore(db).save({
      priority: 1,
      enabled: true,
      selector: { monitorIds: [1] },
      action: { kind: 'discard' },
    });
    expect(() => exportPortableAlerts(db)).toThrow('Ambiguous or missing alert reference');
  } finally {
    database.close();
  }
});

const doc = {
  version: 1,
  rules: [
    {
      priority: 1,
      enabled: true,
      selector: { monitors: ['Source monitor'] },
      action: { kind: 'deliver', channels: ['Source channel'] },
    },
    {
      priority: 2,
      enabled: true,
      selector: { monitors: ['Missing'] },
      action: { kind: 'discard' },
    },
  ],
};
const mapping = {
  monitors: [{ name: 'Source monitor', id: 7 }],
  groups: [],
  channels: [{ name: 'Source channel', id: 9 }],
};

it('requires explicit mappings, detects stale previews and imports only complete rules atomically', () => {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  const writer = { actor: 'user:synthetic', ipAddress: '127.0.0.1', at: 100 };
  try {
    db.exec(`INSERT INTO monitors(id,name) VALUES(7,'Local monitor');
      INSERT INTO notification_channels(id,name,type,secret,created_at) VALUES(9,'Local channel','webhook','synthetic-secret','2026-01-01');`);
    const preview = previewPortableAlerts(db, doc, mapping);
    expect(preview.rules.map(({ status }) => status)).toEqual(['ready', 'missing-reference']);
    db.prepare("UPDATE monitors SET name='Renamed' WHERE id=7").run();
    expect(applyPortableAlerts(db, doc, mapping, preview.token, writer)).toEqual({
      status: 'stale',
    });
    const current = previewPortableAlerts(db, doc, mapping);
    db.exec(
      "CREATE TRIGGER fail_import_audit BEFORE INSERT ON audit_events BEGIN SELECT RAISE(ABORT, 'synthetic failure'); END",
    );
    expect(() => applyPortableAlerts(db, doc, mapping, current.token, writer)).toThrow(
      'synthetic failure',
    );
    expect(createAlertRoutingStore(db).list()).toEqual([]);
    db.exec('DROP TRIGGER fail_import_audit');
    expect(applyPortableAlerts(db, doc, mapping, current.token, writer)).toEqual({
      status: 'applied',
      created: 1,
    });
    expect(createAlertRoutingStore(db).list()).toMatchObject([
      { selector: { monitorIds: [7] }, action: { channelIds: [9] } },
    ]);
    expect(previewPortableAlerts(db, doc, mapping).rules[0].status).toBe('priority-conflict');
  } finally {
    database.close();
  }
});
