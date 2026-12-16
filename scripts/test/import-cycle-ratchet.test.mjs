import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cycleDrift, cycleFiles, readCycleBaseline } from '../ci/import-cycle-ratchet.mjs';

test('reports cycles outside the baseline and baseline files that left every cycle', () => {
  assert.deepEqual(cycleDrift(['a.ts', 'c.ts'], ['a.ts', 'b.ts']), {
    added: ['c.ts'],
    resolved: ['b.ts'],
  });
});

test('no file outside the import-cycle baseline starts an import cycle', () => {
  const { added, resolved } = cycleDrift(cycleFiles(), readCycleBaseline());
  assert.deepEqual(added, [], 'Break the new cycle; the baseline only holds main’s cycles.');
  assert.deepEqual(resolved, [], 'Remove the resolved files from import-cycle-baseline.json.');
});
