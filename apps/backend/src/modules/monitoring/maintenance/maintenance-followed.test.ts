import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { CARD_SCHEMA } from '../../../test-support/test-card-schema.js';
import { followedRecovery } from './maintenance-followed.js';

const START = 1_000_000;
const END = 1_600_000;
let db: DatabaseSync;

const reading = (
  id: number,
  at: number,
  status: 'available' | 'unavailable' | 'unknown',
  reason = status === 'available'
    ? 'responding'
    : status === 'unknown'
      ? 'maintenance'
      : 'no-response',
) =>
  db
    .prepare(
      'INSERT INTO service_observation_history(service_id,signature,observed_at,observation) VALUES(?,?,?,?)',
    )
    .run(
      id,
      's',
      at,
      JSON.stringify({
        status,
        reason,
        lastAttempt: new Date(at).toISOString(),
        httpStatus: null,
        latencyMs: null,
      }),
    );

beforeEach(() => {
  db = new DatabaseSync(':memory:');
  db.exec(`${CARD_SCHEMA}
    CREATE TABLE service_observation_history(id INTEGER PRIMARY KEY,service_id INTEGER,signature TEXT,observed_at INTEGER,observation TEXT);
    CREATE TABLE service_maintenance(id INTEGER PRIMARY KEY,service_id INTEGER,starts_at INTEGER,ends_at INTEGER,note TEXT);
    CREATE TABLE service_dependencies(service_id INTEGER,depends_on_id INTEGER,created_at INTEGER);
    INSERT INTO monitors(id,name,check_interval,check_url) VALUES(1,'Database',60,'https://db.test'),(2,'App',60,'https://app.test'),(3,'Worker',60,'https://w.test'),(4,'Alone',60,'https://a.test');
    INSERT INTO services(id,url) VALUES(1,'https://db.test'),(2,'https://app.test'),(3,'https://w.test'),(4,'https://a.test');
    INSERT INTO service_maintenance VALUES(1,1,${START},${END},'');
    INSERT INTO service_dependencies VALUES(2,1,0),(3,2,0);`);
});
afterEach(() => db.close());

it('returns nothing for an unknown or old window and for a window of another service', () => {
  expect(followedRecovery(db, 1, 99, END + 1)).toBeNull();
  expect(followedRecovery(db, 2, 1, END + 1)).toBeNull();
  expect(followedRecovery(db, 1, 1, END + 40 * 86_400_000)).toBeNull();
});

it('lists dependents by depth, marked as a hypothesis, and waits until the window ends', () => {
  const result = followedRecovery(db, 1, 1, START + 10)!;
  expect(result.hypothesis).toBe(true);
  expect(result.items.map((item) => [item.id, item.depth, item.state])).toEqual([
    [2, 1, 'waiting'],
    [3, 2, 'waiting'],
  ]);
});

it('never confirms recovery from a reading older than the window end', () => {
  reading(2, START - 5_000, 'available');
  reading(2, END - 1_000, 'available');
  const [app] = followedRecovery(db, 1, 1, END + 30_000)!.items;
  expect(app).toMatchObject({ id: 2, state: 'waiting', first: null });
  expect(app!.baseline?.status).toBe('available');
});

it('separates a service still failing from one that has no reading', () => {
  reading(2, START - 5_000, 'available');
  reading(2, END + 20_000, 'unavailable');
  reading(3, START - 5_000, 'unavailable');
  const early = followedRecovery(db, 1, 1, END + 30_000)!.items;
  expect(early.find((item) => item.id === 2)).toMatchObject({ state: 'failing' });
  expect(early.find((item) => item.id === 3)).toMatchObject({ state: 'waiting' });
  const late = followedRecovery(db, 1, 1, END + 10 * 60_000)!.items;
  expect(late.find((item) => item.id === 3)).toMatchObject({ state: 'no-reading', first: null });
});

it('skips maintenance and blocked readings and takes the first valid one', () => {
  reading(2, END + 5_000, 'unknown', 'maintenance');
  reading(2, END + 10_000, 'unknown', 'destination-blocked');
  reading(2, END + 20_000, 'available');
  reading(2, END + 80_000, 'unavailable');
  const app = followedRecovery(db, 1, 1, END + 120_000)!.items.find((item) => item.id === 2)!;
  expect(app).toMatchObject({ state: 'recovered' });
  expect(app.first?.observedAt).toBe(new Date(END + 20_000).toISOString());
});

it('reports an empty list for a service with no recorded dependents and omits addresses', () => {
  db.prepare('INSERT INTO service_maintenance VALUES(2,4,?,?,?)').run(START, END, 'note');
  const result = followedRecovery(db, 4, 2, END + 1)!;
  expect(result.items).toEqual([]);
  expect(JSON.stringify(followedRecovery(db, 1, 1, END + 1))).not.toContain('https://');
});
