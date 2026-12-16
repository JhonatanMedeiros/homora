import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it, vi } from 'vitest';
import { createObservationStore } from './observations.js';
import { createRollupStore } from './rollup.js';
import type { ServiceStatus } from './monitor.js';
import { CARD_SCHEMA } from '../../test-support/test-card-schema.js';

const schema = `${CARD_SCHEMA}
  CREATE TABLE config_version(id INTEGER PRIMARY KEY,version INTEGER);
  INSERT INTO config_version VALUES(1,1);
  CREATE TABLE service_observations(service_id INTEGER PRIMARY KEY,signature TEXT,observation TEXT);
  CREATE TABLE service_observation_history(id INTEGER PRIMARY KEY,service_id INTEGER,signature TEXT,observed_at INTEGER,observation TEXT,status TEXT GENERATED ALWAYS AS (json_extract(observation,'$.status')) VIRTUAL,latency_ms REAL GENERATED ALWAYS AS (json_extract(observation,'$.latencyMs')) VIRTUAL,UNIQUE(service_id,observed_at,signature));`;
const service = (id: number) => ({
  id,
  name: `S${id}`,
  url: `https://s${id}.test`,
  category: 'Home',
  description: '',
  icon: '',
  position: id,
  allowPrivate: false,
  checkType: 'http' as const,
  checkInterval: 30,
});
const state = (at: number, status: ServiceStatus['status'] = 'available'): ServiceStatus => ({
  status,
  lastAttempt: new Date(at).toISOString(),
  reason: status === 'available' ? 'responding' : 'no-response',
  httpStatus: status === 'available' ? 200 : null,
  latencyMs: status === 'available' ? 10 : null,
});
const open = () => {
  const db = new DatabaseSync(':memory:');
  db.exec(schema);
  for (const id of [1, 2, 3])
    db.prepare(
      "INSERT INTO service_cards(id,url,allow_private,check_type,check_interval) VALUES(?,?,0,'http',30)",
    ).run(id, `https://s${id}.test`);
  return db;
};
const count = (db: DatabaseSync, table: string) =>
  (db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;

describe('observation publishing', () => {
  it('writes only rows that changed and removes rows of services that disappeared', () => {
    const db = open();
    try {
      const store = createObservationStore(db);
      const now = Date.now() - 1000;
      const services = [service(1), service(2), service(3)];
      store.publish(services, { 1: state(now), 2: state(now), 3: state(now) });
      expect(count(db, 'service_observations')).toBe(3);
      expect(count(db, 'service_observation_history')).toBe(3);
      // Same snapshot again: nothing new.
      store.publish(services, { 1: state(now), 2: state(now), 3: state(now) });
      expect(count(db, 'service_observation_history')).toBe(3);
      // Only service 2 has a new check.
      store.publish(services, { 1: state(now), 2: state(now + 500, 'unavailable'), 3: state(now) });
      expect(count(db, 'service_observation_history')).toBe(4);
      expect(
        db.prepare('SELECT observation FROM service_observations WHERE service_id=2').get(),
      ).toMatchObject({ observation: expect.stringContaining('unavailable') as string });
      // Service 3 was deleted.
      store.publish([service(1), service(2)], {
        1: state(now),
        2: state(now + 500, 'unavailable'),
      });
      expect(count(db, 'service_observations')).toBe(2);
    } finally {
      db.close();
    }
  });

  it('rewrites everything after clear() even if the process remembered the previous rows', () => {
    const db = open();
    try {
      const store = createObservationStore(db);
      const now = Date.now() - 1000;
      store.publish([service(1)], { 1: state(now) });
      store.clear();
      expect(count(db, 'service_observations')).toBe(0);
      store.publish([service(1)], { 1: state(now) });
      expect(count(db, 'service_observations')).toBe(1);
    } finally {
      db.close();
    }
  });

  it('throttles history and rollup pruning to once per hour during publish and supports explicit prune()', () => {
    vi.useFakeTimers();
    const base = Date.parse('2026-11-11T12:05:00.000Z');
    vi.setSystemTime(base);
    const db = open();
    db.exec(
      'CREATE TABLE service_uptime_rollup(service_id INTEGER NOT NULL,hour INTEGER NOT NULL,up INTEGER NOT NULL DEFAULT 0,down INTEGER NOT NULL DEFAULT 0,unknown INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(service_id,hour))',
    );
    try {
      const rollup = createRollupStore(db);
      const store = createObservationStore(db, rollup);
      const insertHistory = db.prepare(
        'INSERT INTO service_observation_history(service_id,signature,observed_at,observation) VALUES(1,?,?,?)',
      );
      const insertRollup = db.prepare(
        'INSERT INTO service_uptime_rollup(service_id,hour,up,down) VALUES(1,?,1,0)',
      );
      const expiredHistory = base - 31 * 86_400_000;
      const expiredRollup = base - 101 * 86_400_000;
      const expiredHistoryCount = () =>
        (
          db
            .prepare(
              "SELECT COUNT(*) AS n FROM service_observation_history WHERE signature LIKE 'old-%'",
            )
            .get() as { n: number }
        ).n;
      const expiredRollupCount = () =>
        (
          db
            .prepare('SELECT COUNT(*) AS n FROM service_uptime_rollup WHERE hour=?')
            .get(expiredRollup) as { n: number }
        ).n;

      insertHistory.run('old-1', expiredHistory, JSON.stringify(state(expiredHistory)));
      insertRollup.run(expiredRollup);
      store.publish([service(1)], { 1: state(base - 1000) });
      expect(expiredHistoryCount()).toBe(0);
      expect(expiredRollupCount()).toBe(0);

      // Within the hour, publish skips pruning.
      vi.advanceTimersByTime(30 * 60_000);
      insertHistory.run('old-2', expiredHistory, JSON.stringify(state(expiredHistory)));
      insertRollup.run(expiredRollup);
      store.publish([service(1)], { 1: state(Date.now() - 1000) });
      expect(expiredHistoryCount()).toBe(1);
      expect(expiredRollupCount()).toBe(1);

      // Once an hour has passed, publish prunes again.
      vi.advanceTimersByTime(30 * 60_000);
      store.publish([service(1)], { 1: state(Date.now() - 1000) });
      expect(expiredHistoryCount()).toBe(0);
      expect(expiredRollupCount()).toBe(0);

      // Explicit prune() runs immediately even within the throttle window.
      insertHistory.run('old-3', expiredHistory, JSON.stringify(state(expiredHistory)));
      insertRollup.run(expiredRollup);
      store.prune(Date.now());
      expect(expiredHistoryCount()).toBe(0);
      expect(expiredRollupCount()).toBe(0);
    } finally {
      db.close();
      vi.useRealTimers();
    }
  });

  it('prunes a large backlog in batches across publishes, then returns to the hourly pace', () => {
    vi.useFakeTimers();
    const base = Date.parse('2026-11-11T12:05:00.000Z');
    vi.setSystemTime(base);
    const db = open();
    db.exec(
      'CREATE TABLE service_uptime_rollup(service_id INTEGER NOT NULL,hour INTEGER NOT NULL,up INTEGER NOT NULL DEFAULT 0,down INTEGER NOT NULL DEFAULT 0,unknown INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(service_id,hour))',
    );
    try {
      const store = createObservationStore(db, createRollupStore(db));
      const expiredHistory = base - 31 * 86_400_000;
      const expiredRollup = base - 101 * 86_400_000;
      const addHistory = db.prepare(
        'INSERT INTO service_observation_history(service_id,signature,observed_at,observation) VALUES(1,?,?,?)',
      );
      const addRollup = db.prepare(
        'INSERT INTO service_uptime_rollup(service_id,hour,up,down) VALUES(1,?,1,0)',
      );
      // As if the server had been off for days: more expired rows than one prune deletes.
      db.exec('BEGIN');
      for (let i = 0; i < 2500; i++) {
        addHistory.run(`old-${i}`, expiredHistory - i, JSON.stringify(state(expiredHistory)));
        addRollup.run(expiredRollup - i * 3_600_000);
      }
      db.exec('COMMIT');
      const rows = (sql: string) => (db.prepare(sql).get() as { n: number }).n;
      const left = () => ({
        history: rows(
          "SELECT COUNT(*) AS n FROM service_observation_history WHERE signature LIKE 'old-%'",
        ),
        rollup: rows(
          `SELECT COUNT(*) AS n FROM service_uptime_rollup WHERE hour<=${expiredRollup}`,
        ),
      });
      const tick = () => {
        vi.advanceTimersByTime(10_000);
        store.publish([service(1)], { 1: state(Date.now() - 1000) });
      };

      store.publish([service(1)], { 1: state(base - 1000) });
      expect(left()).toEqual({ history: 1500, rollup: 1500 });
      // The backlog keeps pruning on the next publishes, well within the hourly interval.
      tick();
      expect(left()).toEqual({ history: 500, rollup: 500 });
      tick();
      expect(left()).toEqual({ history: 0, rollup: 0 });

      // Once it is cleared, publish waits for the hour again.
      addHistory.run('old-late', expiredHistory, JSON.stringify(state(expiredHistory)));
      tick();
      tick();
      expect(left().history).toBe(1);
    } finally {
      db.close();
      vi.useRealTimers();
    }
  });
});

describe('cached uptime', () => {
  it('shares one computation, serves the cache, and recomputes after a configuration change', async () => {
    const db = open();
    try {
      const store = createObservationStore(db);
      const now = Date.now();
      store.publish([service(1)], { 1: state(now - 1000) });
      const [a, b] = await Promise.all([
        store.uptimeBody('24h', now),
        store.uptimeBody('24h', now),
      ]);
      expect(b).toBe(a);
      expect(JSON.parse(a.toString())).toEqual(store.uptime('24h', now));
      // New history arrives but the cached answer is still fresh.
      db.prepare(
        'INSERT INTO service_observation_history(service_id,signature,observed_at,observation) VALUES(1,\'x\',?,\'{"status":"available","latencyMs":1}\')',
      ).run(now - 500);
      expect(await store.uptimeBody('24h', now + 1000)).toBe(a);
      // After the TTL it is recomputed.
      expect(await store.uptimeBody('24h', now + 11_000)).not.toBe(a);
      // A configuration change drops it at once.
      db.prepare('UPDATE config_version SET version=version+1').run();
      db.prepare('DELETE FROM monitors WHERE id=1').run();
      expect(
        Object.keys(JSON.parse((await store.uptimeBody('24h', now + 1500)).toString()) as object),
      ).toEqual(['2', '3']);
    } finally {
      db.close();
    }
  });
});
