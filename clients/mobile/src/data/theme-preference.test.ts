import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parsePreferences, THEMES } from './theme-preference.ts';

test('keeps a stored theme', () => {
  for (const theme of THEMES)
    assert.deepEqual(parsePreferences(JSON.stringify({ theme })), { theme });
});

test('follows the system without a readable choice', () => {
  for (const text of [null, '', '{', 'null', '{"theme":"blue"}'])
    assert.deepEqual(parsePreferences(text), { theme: 'system' }, String(text));
});
