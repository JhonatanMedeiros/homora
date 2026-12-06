import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { collectPrepared, excess, prepareCalls, readBaseline } from '../ci/sql-prepare-ratchet.mjs';

const repo = resolve(import.meta.dirname, '../..');

test('counts every prepare() call, whatever holds the connection', () => {
  const source = `
    db.prepare('select 1').get();
    const statement = this.db.prepare('select 2');
    sqlite?.prepare('select 3');
    const prepared = prepare('not a statement');
    syncDatabase(db).select().from(services).all();
  `;
  assert.equal(prepareCalls('sample.ts', source), 3);
});

test('reports only files whose prepared SQL grew, new files included', () => {
  const baseline = { 'a.ts': 2, 'b.ts': 1 };
  assert.deepEqual(excess({ 'a.ts': 2, 'b.ts': 0, 'c.ts': 1 }, baseline), [
    { file: 'c.ts', count: 1, allowed: 0 },
  ]);
  assert.deepEqual(excess({ 'a.ts': 3 }, baseline), [{ file: 'a.ts', count: 3, allowed: 2 }]);
});

test('the backend adds no prepared SQL outside monitoring analytics', () => {
  const found = collectPrepared(repo);
  assert.deepEqual(excess(found, readBaseline()), [], 'Query through Drizzle (ADR 0050).');
  assert.deepEqual(
    found,
    readBaseline(),
    'Less prepared SQL: record it with `node scripts/ci/sql-prepare-ratchet.mjs --write`.',
  );
});
