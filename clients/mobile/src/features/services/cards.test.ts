import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  attentionFirst,
  cardGroups,
  favoriteIds,
  favoriteServices,
  rows,
  toggleFavorite,
  type Filter,
} from './cards.ts';
import { service, status } from './test-status.ts';

const answer = status(
  [
    service(1, { name: 'Backup', status: 'unavailable', groupId: 2, position: 1 }),
    service(2, { name: 'Mídia', groupId: 1, position: 1, pinned: true }),
    service(3, { name: 'Photos', groupId: 1, position: 0, degraded: true }),
    service(4, { name: 'Router' }),
  ],
  {
    groups: [
      { id: 1, name: 'Media' },
      { id: 2, name: 'Storage' },
    ],
  },
);
const names = (query: string, filter: Filter, favorites: number[] = []) =>
  cardGroups(answer, { query, filter, favorites: new Set(favorites) }).map((group) => [
    group.name,
    group.services.map((item) => item.name),
  ]);

test('arranges the cards as the web does, with ungrouped services last', () => {
  assert.deepEqual(names('', 'all'), [
    ['Media', ['Photos', 'Mídia']],
    ['Storage', ['Backup']],
    [null, ['Router']],
  ]);
});

test('searches without caring about case or accents', () => {
  assert.deepEqual(names(' MIDIA ', 'all'), [['Media', ['Mídia']]]);
  assert.deepEqual(names('nothing', 'all'), []);
});

test('filters what needs attention, including slow services, and favorites', () => {
  assert.deepEqual(names('', 'attention'), [
    ['Media', ['Photos']],
    ['Storage', ['Backup']],
  ]);
  assert.deepEqual(names('', 'favorites', [4]), [[null, ['Router']]]);
});

test('keeps the order of a server without groups', () => {
  const old = status([service(2, { name: 'b' }), service(1, { name: 'a' })], { features: [] });
  const [group] = cardGroups(old, { query: '', filter: 'all', favorites: new Set() });
  assert.deepEqual(
    group?.services.map((item) => item.name),
    ['b', 'a'],
  );
});

test('starts favorites from the web pins and then follows only this phone', () => {
  assert.deepEqual([...favoriteIds(answer.services, null)], [2]);
  assert.deepEqual(toggleFavorite(answer.services, null, 4), [2, 4]);
  assert.deepEqual(toggleFavorite(answer.services, null, 2), []);
  // Choosing nothing is a choice: the pins do not come back.
  assert.deepEqual([...favoriteIds(answer.services, [])], []);
});

test('splits cards into grid rows', () => {
  assert.deepEqual(rows([1, 2, 3], 2), [[1, 2], [3]]);
  assert.deepEqual(rows([], 2), []);
});

test('puts what is offline before what is slow, unknown or in maintenance', () => {
  const list = [
    service(1, { name: 'Maintained', status: 'unknown', maintenance: true }),
    service(2, { name: 'Unknown', status: 'unknown' }),
    service(3, { name: 'Slow', degraded: true }),
    service(4, { name: 'Down', status: 'unavailable' }),
    service(5, { name: 'Fine' }),
  ];
  assert.deepEqual(
    attentionFirst(list).map((item) => item.name),
    ['Down', 'Slow', 'Unknown', 'Maintained'],
  );
});

test('orders favorites as chosen on the phone, or as pinned on the web', () => {
  const list = [
    service(1, { name: 'B', pinned: true, pinnedPosition: 1 }),
    service(2, { name: 'A', pinned: true, pinnedPosition: 0 }),
    service(3, { name: 'C', pinned: true }),
  ];
  assert.deepEqual(
    favoriteServices(list, null).map((item) => item.id),
    [2, 1, 3],
  );
  assert.deepEqual(
    favoriteServices(list, [3, 9, 1]).map((item) => item.id),
    [3, 1],
  );
});
