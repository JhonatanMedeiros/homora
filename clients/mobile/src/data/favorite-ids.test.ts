import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseFavorites, rekeyFavorites, serializeFavorites } from './favorite-ids.ts';

const url = 'https://homora.example.com';
const other = 'https://other.example.com';

test('keeps the choice of each server, including choosing nothing', () => {
  const one = serializeFavorites(null, url, [3, 1]);
  const both = serializeFavorites(one, other, []);
  assert.deepEqual(parseFavorites(both, url), [3, 1]);
  assert.deepEqual(parseFavorites(both, other), []);
  const forgotten = serializeFavorites(both, url, null);
  assert.equal(parseFavorites(forgotten, url), null);
  assert.deepEqual(parseFavorites(forgotten, other), []);
});

test('keeps the choice stored for a single server by earlier releases', () => {
  const stored = JSON.stringify({ url, ids: [2] });
  assert.deepEqual(parseFavorites(stored, url), [2]);
  assert.deepEqual(parseFavorites(serializeFavorites(stored, other, [5]), url), [2]);
});

test('ignores unknown servers and unreadable files', () => {
  assert.equal(parseFavorites(serializeFavorites(null, url, [1]), other), null);
  for (const text of ['not json', null, '{"servers":{"x":1}}'])
    assert.equal(parseFavorites(text, url), null);
});

test('moves the choice kept by address to its pairing', () => {
  const stored = serializeFavorites(serializeFavorites(null, url, [4]), other, [5]);
  const moved = rekeyFavorites(stored, url, 'pairing-1');
  assert.deepEqual(parseFavorites(moved, 'pairing-1'), [4]);
  assert.equal(parseFavorites(moved, url), null);
  assert.deepEqual(parseFavorites(moved, other), [5]);
  assert.equal(rekeyFavorites(stored, 'https://unknown.example.com', 'pairing-2'), null);
});
