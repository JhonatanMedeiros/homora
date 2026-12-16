import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { createDatabase, getSqliteHandle } from './index.js';
import { APPEARANCE_MIGRATIONS, UNDO_APPEARANCE } from './appearance-migrations.test-support.js';
import { UNDO_INVENTORY } from './inventory-rollback.js';

const TABLES = [
  'knowledge_run_steps',
  'knowledge_runs',
  'knowledge_runbook_monitors',
  'knowledge_runbook_revisions',
  'knowledge_runbooks',
  'knowledge_resolution_dependencies',
  'knowledge_resolutions',
  'knowledge_incident_context',
  'knowledge_monitors',
];

let directory: string;
let path: string;

/** A populated database as the previous release leaves it. */
beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), 'homora-knowledge-upgrade-'));
  path = join(directory, 'test.sqlite');
  const first = createDatabase(path);
  getSqliteHandle(first.db).exec(`
    INSERT INTO monitors(id,name,check_url) VALUES(100,'Media','https://media.example.test');
    INSERT INTO services(id,url,category,description) VALUES(100,'https://media.example.test/','Lab','Card');
    INSERT INTO service_incidents(id,service_id,started_at,ended_at,reason,http_status)
      VALUES(10,100,1000,2000,'error-status',502);
    INSERT INTO incident_updates(incident_id,phase,message,author,created_at)
      VALUES(10,'identified','Private note','user:u1',1500);
    INSERT INTO agent_identities(id,name,token_hash,scopes,created_at)
      VALUES('a','Agent','hash','["incidents:read"]',1);
    ALTER TABLE monitors DROP COLUMN connectivity_reference;
    ${UNDO_APPEARANCE}
    ${UNDO_INVENTORY}
    ${TABLES.map((table) => `DROP TABLE ${table};`).join('\n')}
    DELETE FROM __drizzle_migrations WHERE id IN (SELECT id FROM __drizzle_migrations ORDER BY created_at DESC LIMIT ${4 + APPEARANCE_MIGRATIONS});
  `);
  first.close();
});
afterEach(() => rmSync(directory, { recursive: true, force: true }));

function preserved(db: ReturnType<typeof getSqliteHandle>) {
  expect(db.prepare('SELECT reason,http_status,ended_at FROM service_incidents').get()).toEqual({
    reason: 'error-status',
    http_status: 502,
    ended_at: 2000,
  });
  expect(db.prepare('SELECT message FROM incident_updates').get()).toEqual({
    message: 'Private note',
  });
  // An existing token gains nothing.
  expect(db.prepare('SELECT scopes FROM agent_identities').get()).toEqual({
    scopes: '["incidents:read"]',
  });
  expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
}

it('adds operational memory without changing incidents, updates or agent scopes', () => {
  const upgraded = createDatabase(path);
  const db = getSqliteHandle(upgraded.db);
  expect(upgraded.migrations.appliedNow).toBe(4 + APPEARANCE_MIGRATIONS);
  preserved(db);
  for (const table of TABLES)
    expect(db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get(), table).toEqual({ n: 0 });
  upgraded.close();
});

it('rolls the whole migration back when a part of it fails', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const broken = new DatabaseSync(path);
  // The migration creates this table last, after the others.
  broken.exec('CREATE TABLE knowledge_runs (id INTEGER)');
  broken.close();
  expect(() => createDatabase(path)).toThrow(/knowledge_runs/u);
  const after = new DatabaseSync(path);
  preserved(after);
  expect(
    after
      .prepare(
        "SELECT COUNT(*) AS n FROM sqlite_master WHERE name LIKE 'knowledge\\_%' ESCAPE '\\'",
      )
      .get(),
  ).toEqual({ n: 1 });
  after.close();
});

it('keeps a resolution when its incident and monitor go away', () => {
  const database = createDatabase(path);
  const db = getSqliteHandle(database.db);
  db.exec(`
    INSERT INTO knowledge_monitors(monitor_id,uid) VALUES(100,'uid-1');
    INSERT INTO knowledge_resolutions(incident_id,monitor_uid,monitor_name,origin,started_at,
      ended_at,reason,solution,author,created_at,updated_at)
      VALUES(10,'uid-1','Media','automatic',1000,2000,'error-status','Restart it','user:u1',1,1);
    DELETE FROM monitors WHERE id=100;
  `);
  expect(db.prepare('SELECT incident_id,solution FROM knowledge_resolutions').get()).toEqual({
    incident_id: null,
    solution: 'Restart it',
  });
  expect(db.prepare('SELECT COUNT(*) AS n FROM knowledge_monitors').get()).toEqual({ n: 0 });
  database.close();
});
