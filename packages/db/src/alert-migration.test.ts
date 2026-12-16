import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { createDatabase, getSqliteHandle } from './index.js';
import { APPEARANCE_MIGRATIONS, UNDO_APPEARANCE } from './appearance-migrations.test-support.js';
import { UNDO_INVENTORY } from './inventory-rollback.js';

function preparePreviousSchema(db: ReturnType<typeof getSqliteHandle>) {
  db.exec(`
  INSERT INTO monitors(id,name) VALUES(101,'API');
  INSERT INTO service_incidents(id,service_id,started_at,reason,failed_checks)
    VALUES(1,101,1000,'no-response',2);
  INSERT INTO notification_channels(name,type,secret,enabled,created_at)
    VALUES('Existing','webhook','sealed-placeholder',1,'2026-01-01');
  INSERT INTO notification_states(service_id,state) VALUES(101,'{"status":"unavailable"}');
  ALTER TABLE monitors DROP COLUMN connectivity_reference;
  ${UNDO_APPEARANCE}
  ${UNDO_INVENTORY}
  DROP TABLE knowledge_run_steps;
  DROP TABLE knowledge_runs;
  DROP TABLE knowledge_runbook_monitors;
  DROP TABLE knowledge_runbook_revisions;
  DROP TABLE knowledge_runbooks;
  DROP TABLE knowledge_resolution_dependencies;
  DROP TABLE knowledge_resolutions;
  DROP TABLE knowledge_incident_context;
  DROP TABLE knowledge_monitors;
  DROP TABLE alert_source_events;
  DROP TABLE alert_measurement_acknowledgements;
  DROP TABLE alert_incident_acknowledgements;
  DROP TABLE alert_silences;
  DROP TABLE alert_delivery_attempts;
  DROP TABLE alert_delivery_jobs;
  DROP TABLE alert_follow_ups;
  DROP TABLE alert_group_members;
  DROP TABLE alert_groups;
  DROP TABLE alert_decisions;
  DROP TABLE alert_routing_rules;
  DELETE FROM __drizzle_migrations WHERE id IN (SELECT id FROM __drizzle_migrations ORDER BY created_at DESC LIMIT ${5 + APPEARANCE_MIGRATIONS});
`);
}

it('adds alert routing without changing existing notification and incident data', () => {
  const directory = mkdtempSync(join(tmpdir(), 'homora-alert-routing-migration-'));
  const path = join(directory, 'test.sqlite');
  try {
    const original = createDatabase(path);
    const db = getSqliteHandle(original.db);
    preparePreviousSchema(db);
    original.close();
    const upgraded = createDatabase(path);
    try {
      const sqlite = getSqliteHandle(upgraded.db);
      expect(upgraded.migrations.appliedNow).toBe(5 + APPEARANCE_MIGRATIONS);
      expect(sqlite.prepare('SELECT name,secret FROM notification_channels').get()).toEqual({
        name: 'Existing',
        secret: 'sealed-placeholder',
      });
      expect(sqlite.prepare('SELECT state FROM notification_states').get()).toEqual({
        state: '{"status":"unavailable"}',
      });
      expect(sqlite.prepare('SELECT ended_at,failed_checks FROM service_incidents').get()).toEqual({
        ended_at: null,
        failed_checks: 2,
      });
      expect(sqlite.prepare('SELECT COUNT(*) AS n FROM alert_routing_rules').get()).toEqual({
        n: 0,
      });
      expect(sqlite.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    } finally {
      upgraded.close();
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
