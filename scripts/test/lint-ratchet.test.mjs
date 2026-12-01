import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compare, countByRule } from '../ci/lint-ratchet.mjs';

test('only warnings are counted, by rule', () => {
  const diagnostics = [
    { code: 'b', severity: 'warning' },
    { code: 'a', severity: 'warning' },
    { code: 'b', severity: 'warning' },
    { code: 'a', severity: 'error' },
  ];
  assert.deepEqual(countByRule(diagnostics), { a: 1, b: 2 });
});

test('a rule that grows or appears fails; one that shrinks or disappears is reported', () => {
  const { grown, shrunk } = compare({ a: 2, b: 1, c: 1 }, { a: 3, b: 1, d: 1 });
  assert.deepEqual(
    grown.map((change) => change.rule),
    ['a', 'd'],
  );
  assert.deepEqual(
    shrunk.map((change) => change.rule),
    ['c'],
  );
});
