import { DatabaseSync } from 'node:sqlite';
import { afterEach, expect, it } from 'vitest';
import { CARD_SCHEMA } from '../../../test-support/test-card-schema.js';
import { createMonitoringSource } from '../service-source.js';
import { createObservationStore } from '../observations.js';
import { explainService } from './explanation.js';

let db: DatabaseSync;
const now = Date.parse('2026-11-11T12:00:00Z');
afterEach(() => db?.close());

function setup() {
  db = new DatabaseSync(':memory:');
  db.exec(`${CARD_SCHEMA}
    CREATE TABLE service_maintenance(service_id INTEGER,starts_at INTEGER,ends_at INTEGER);
    CREATE TABLE service_observations(service_id INTEGER PRIMARY KEY,signature TEXT,observation TEXT);
    CREATE TABLE service_observation_history(id INTEGER PRIMARY KEY,service_id INTEGER,signature TEXT,observed_at INTEGER,observation TEXT,UNIQUE(service_id,observed_at,signature));`);
}
const reading = (reason: string, age: number) => ({
  status: reason === 'responding' ? ('available' as const) : ('unknown' as const),
  reason: reason as 'responding',
  lastAttempt: new Date(now - age).toISOString(),
  httpStatus: null,
  latencyMs: null,
});

it('names the cause of each state without opening logs', () => {
  setup();
  const card = db.prepare(
    'INSERT INTO service_cards(id,name,url,check_interval,check_url) VALUES(?,?,?,30,?)',
  );
  card.run(1, 'Ok', 'https://ok.test', null);
  card.run(2, 'Blocked', 'https://b.test', null);
  card.run(3, 'Maint', 'https://m.test', null);
  card.run(4, 'Stale', 'https://s.test', null);
  card.run(5, 'Fresh agent', 'https://a.test', null);
  card.run(6, 'Never', 'https://n.test', null);
  card.run(7, 'Late agent', 'https://l.test', null);
  db.exec("INSERT INTO service_cards(id,name,url,check_interval) VALUES(8,'No target','',30)");
  db.exec(`INSERT INTO docker_push_sources VALUES('src-1','Rack agent');
    INSERT INTO agent_monitors VALUES(7,'src-1','k7');`);
  createObservationStore(db).publish(createMonitoringSource(db).list(), {
    1: reading('responding', 1_000),
    2: reading('destination-blocked', 1_000),
    3: reading('maintenance', 1_000),
    4: reading('responding', 200_000),
    7: reading('responding', 200_000),
  });
  const cause = (id: number) => explainService(db, id, now)?.cause;
  expect(cause(1)).toBe('ok');
  expect(cause(2)).toBe('blocked');
  expect(cause(3)).toBe('maintenance');
  expect(cause(4)).toBe('stale');
  expect(cause(6)).toBe('not-checked');
  expect(cause(7)).toBe('agent-late');
  expect(cause(8)).toBe('no-target');
  expect(explainService(db, 99, now)).toBeNull();
  expect(explainService(db, 7, now)).toMatchObject({
    source: { kind: 'agent', name: 'Rack agent' },
    intervalSeconds: 30,
    ageSeconds: 200,
  });
  expect(explainService(db, 1, now)).toMatchObject({
    source: { kind: 'homora' },
    reading: { status: 'available', reason: 'responding' },
    openAddress: 'https://ok.test/',
    target: 'https://ok.test/',
  });
});

it('separates the opening address from the real target and drops credentials, query and fragment', () => {
  setup();
  db.exec(`INSERT INTO service_cards(id,name,url,check_url) VALUES
    (1,'A','https://user:INERT-PASSWORD@app.test:8443/open?token=INERT-TOKEN#INERT-FRAGMENT','http://10.0.0.5:9000/health?key=INERT-KEY')`);
  const result = explainService(db, 1, now)!;
  expect(result.openAddress).toBe('https://app.test:8443/open');
  expect(result.target).toBe('http://10.0.0.5:9000/health');
  expect(JSON.stringify(result)).not.toMatch(/INERT|user:/);
});

it('explains a probe that has no card and works with no agent', () => {
  setup();
  db.exec("INSERT INTO monitors(id,name,check_url) VALUES(5,'Probe','host.test:22?x=INERT')");
  const result = explainService(db, 5, now)!;
  expect(result).toMatchObject({ kind: 'probe', openAddress: null, source: { kind: 'homora' } });
  expect(result.target).toBe('host.test:22');
});
