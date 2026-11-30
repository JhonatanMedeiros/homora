import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseFavorites, serializeFavorites } from './favorite-ids.ts';

const url = 'https://homora.example.com';

test('keeps the choice of one server, including choosing nothing', () => {
  assert.deepEqual(parseFavorites(serializeFavorites(url, [3, 1]), url), [3, 1]);
  assert.deepEqual(parseFavorites(serializeFavorites(url, []), url), []);
});

test('ignores another server and unreadable files', () => {
  assert.equal(parseFavorites(serializeFavorites(url, [1]), 'https://other.example.com'), null);
  assert.equal(parseFavorites('not json', url), null);
  assert.equal(parseFavorites(null, url), null);
});
