import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseShortcuts, serializeShortcuts } from '../../data/shortcut-choices.ts';
import { moved, shortcutPlan } from './plan.ts';

const services = [{ id: 1, name: 'Files' }];

test('publishes the chosen destinations in order', () => {
  assert.deepEqual(shortcutPlan([1, 'incidents'], services).items, [
    { kind: 'service', id: 1, name: 'Files' },
    { kind: 'incidents' },
  ]);
});

test('drops a removed service for good', () => {
  assert.deepEqual(shortcutPlan(['favorites', 9], services).kept, ['favorites']);
});

test('keeps the choice while the server cannot be read', () => {
  const plan = shortcutPlan(['favorites', 1]);
  assert.deepEqual(plan.kept, ['favorites', 1]);
  assert.deepEqual(plan.items, [{ kind: 'favorites' }]);
});

test('moves a shortcut without leaving the list', () => {
  assert.deepEqual(moved(['favorites', 'incidents', 1], 2, -1), ['favorites', 1, 'incidents']);
  assert.deepEqual(moved(['favorites'], 0, -1), ['favorites']);
});

test('keeps each pairing apart and starts with favorites and incidents', () => {
  const text = serializeShortcuts(null, 'a', [3, 3, 'incidents']);
  assert.deepEqual(parseShortcuts(text, 'a'), [3, 'incidents']);
  assert.deepEqual(parseShortcuts(text, 'b'), ['favorites', 'incidents']);
  assert.deepEqual(parseShortcuts(serializeShortcuts(text, 'a', null), 'a'), [
    'favorites',
    'incidents',
  ]);
  assert.deepEqual(parseShortcuts('not json', 'a'), ['favorites', 'incidents']);
});

test('keeps an empty choice empty', () => {
  assert.deepEqual(parseShortcuts(serializeShortcuts(null, 'a', []), 'a'), []);
});
