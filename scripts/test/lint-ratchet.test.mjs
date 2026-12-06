import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compare, countByFile } from '../ci/lint-ratchet.mjs';

test('only warnings are counted, by rule and file', () => {
  const diagnostics = [
    { code: 'b', severity: 'warning', filename: '/repo/src/b.ts' },
    { code: 'a', severity: 'warning', filename: '/repo/src/a.ts' },
    { code: 'b', severity: 'warning', filename: '/repo/src/b.ts' },
    { code: 'b', severity: 'warning', filename: '/repo/src/c.ts' },
    { code: 'a', severity: 'error', filename: '/repo/src/a.ts' },
  ];
  assert.deepEqual(countByFile(diagnostics, '/repo'), {
    a: { 'src/a.ts': 1 },
    b: { 'src/b.ts': 2, 'src/c.ts': 1 },
  });
});

test('a warning moved to another file fails, and a removed one is reported', () => {
  const { grown, shrunk } = compare(
    { a: { 'src/one.ts': 2, 'src/two.ts': 1 }, b: { 'src/one.ts': 1 } },
    { a: { 'src/one.ts': 1, 'src/two.ts': 1, 'src/three.ts': 1 }, c: { 'src/one.ts': 1 } },
  );
  assert.deepEqual(
    grown.map((change) => `${change.rule} ${change.file}`),
    ['a src/three.ts', 'c src/one.ts'],
  );
  assert.deepEqual(
    shrunk.map((change) => `${change.rule} ${change.file}`),
    ['a src/one.ts', 'b src/one.ts'],
  );
});
