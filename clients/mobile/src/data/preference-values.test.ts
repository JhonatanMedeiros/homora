import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parsePreferences, THEMES } from './preference-values.ts';

const all = { kind: 'all' };

test('keeps a stored theme and widget choice', () => {
  for (const theme of THEMES)
    assert.deepEqual(parsePreferences(JSON.stringify({ theme })), { theme, widgets: all });
  for (const widgets of [all, { kind: 'favorites' }, { kind: 'group', id: 3 }])
    assert.deepEqual(parsePreferences(JSON.stringify({ widgets })).widgets, widgets);
});

test('follows the system and shows everything without a readable choice', () => {
  for (const text of [null, '', '{', 'null', '{"theme":"blue","widgets":{"kind":"group"}}'])
    assert.deepEqual(parsePreferences(text), { theme: 'system', widgets: all }, String(text));
});
