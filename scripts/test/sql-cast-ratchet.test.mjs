import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { castsInSource, collectCasts, compare } from '../ci/sql-cast-ratchet.mjs';

const repo = resolve(import.meta.dirname, '../..');

test('counts an object or array cast on a prepared sqlite read', () => {
  const source = `
    const statement = db.prepare('select id from monitors');
    const row = db.prepare('select id from monitors').get() as { id: number };
    const rows = statement.all() as EventRow[];
    const known = db.prepare('select id from monitors').get() as Row | undefined;
    const mapped = cache.get('a') as { id: number };
    const body = response.json() as { id: number }[];
    const doubled = db.prepare('select id').get() as unknown as { id: number };
  `;
  assert.deepEqual(castsInSource('sample.ts', source), [
    'get { id: number }',
    'all EventRow[]',
    'get { id: number }',
  ]);
});

test('an added cast fails and a removed cast fails', () => {
  const baseline = { 'apps/backend/src/core/audit.ts': ['all Row[]'] };
  assert.deepEqual(compare(baseline, baseline), { added: [], removed: [] });
  assert.deepEqual(
    compare(baseline, { 'apps/backend/src/core/audit.ts': ['all Row[]', 'get { n: number }'] })
      .added,
    [{ file: 'apps/backend/src/core/audit.ts', cast: 'get { n: number }', count: 1 }],
  );
  assert.equal(compare(baseline, {}).removed.length, 1);
  assert.equal(
    compare(
      { 'apps/backend/src/core/audit.ts': ['all Row[]', 'all Row[]'] },
      { 'apps/backend/src/core/audit.ts': ['all Row[]', 'get { n: number }'] },
    ).added.length,
    1,
  );
});

test('the backend matches the SQL cast baseline', () => {
  const baseline = JSON.parse(
    readFileSync(join(repo, 'scripts/ci/sql-cast-baseline.json'), 'utf8'),
  );
  assert.deepEqual(compare(baseline, collectCasts(repo)), { added: [], removed: [] });
});
