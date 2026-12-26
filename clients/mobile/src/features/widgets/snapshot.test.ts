import assert from 'node:assert/strict';
import { test } from 'node:test';
import { service, status } from '../services/test-status.ts';
import { homeAppearance, homeSnapshot, sharedSelection } from './snapshot.ts';

test('sends what the widgets draw, without addresses or icons', () => {
  const sent = homeSnapshot(
    'pairing-1',
    status([service(1, { groupId: 7, url: 'https://one.example.com' }), service(2)], {
      groups: [{ id: 7, name: 'Media' }],
    }),
    new Set([2]),
  );
  assert.deepEqual(sent.services[0], {
    id: 1,
    name: 'Service 1',
    state: 'available',
    maintenance: false,
    degraded: false,
    groupId: 7,
    favorite: false,
  });
  assert.equal(sent.services[1]!.favorite, true);
  assert.equal(sent.pairing, 'pairing-1');
  assert.deepEqual(sent.groups, [{ id: 7, name: 'Media' }]);
  assert.doesNotMatch(JSON.stringify(sent), /https:|hmd_/);
});

test('never invents the time of an answer', () => {
  assert.equal(homeSnapshot('p', status([], { generatedAt: 'soon' }), new Set()).updatedAt, null);
});

test('carries both palettes, the theme and the discreet choice', () => {
  const look = homeAppearance('light', true);
  assert.deepEqual([look.theme, look.discreet], ['light', true]);
  assert.equal(look.dark.card, '#211c18');
  assert.equal(look.light.card, '#ffffff');
  assert.equal(look.light.hero, '#231c17');
  assert.equal(look.dark.hero, '#2c221c');
});

test('hands the shared widget choice to the native side', () => {
  assert.deepEqual(sharedSelection({ kind: 'all' }), { scope: 'all' });
  assert.deepEqual(sharedSelection({ kind: 'group', id: 3 }), { scope: 'group', id: 3 });
});

test('sends the network summary as counts, and says when the server has none', () => {
  const link = {
    kind: 'external' as const,
    state: 'attention' as const,
    total: 2,
    answering: 1,
    checkedAt: '2026-01-01T00:00:00.000Z',
    downSince: null,
    stale: false,
  };
  const sent = homeSnapshot('p', status([], { network: { links: [link] } }), new Set());
  assert.deepEqual(sent.network, [
    { kind: 'external', state: 'attention', total: 2, answering: 1, stale: false },
  ]);
  assert.equal(homeSnapshot('p', status([]), new Set()).network, null);
  assert.deepEqual(
    homeSnapshot('p', status([], { network: { links: [] } }), new Set()).network,
    [],
  );
});
