import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { castsInSource, collectCasts } from '../ci/sql-cast-ratchet.mjs';

const repo = resolve(import.meta.dirname, '../..');

test('finds every type asserted on a prepared sqlite read', () => {
  const source = `
    const statement = db.prepare('select id from monitors');
    const row = db.prepare('select id from monitors').get() as { id: number };
    const rows = statement.all() as EventRow[];
    const known = db.prepare('select id from monitors').get() as Row | undefined;
    const union = db.prepare('select id from monitors').get() as
      | { id: number }
      | undefined;
    const mapped = cache.get('a') as { id: number };
    const body = response.json() as { id: number }[];
    const doubled = db.prepare('select id').get() as unknown as { id: number };
    const checked = rowSchema.parse(db.prepare('select id').get() as unknown);
  `;
  assert.deepEqual(castsInSource('sample.ts', source), [
    'get { id: number }',
    'all EventRow[]',
    'get Row | undefined',
    'get | { id: number } | undefined',
    'get { id: number }',
  ]);
});

test('the backend asserts no SQL row type', () => {
  assert.deepEqual(collectCasts(repo), {});
});
