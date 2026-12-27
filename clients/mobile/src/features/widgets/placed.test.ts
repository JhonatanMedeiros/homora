import assert from 'node:assert/strict';
import { test } from 'node:test';
import { translator } from '../../i18n/messages.ts';
import { service, status } from '../services/test-status.ts';
import { isConfigurable, readPlaced, selectionText, type PlacedWidget } from './placed.ts';

const t = translator('en-US');
const server = status([service(1)], { groups: [{ id: 7, name: 'Media' }] });
const text = (selection: PlacedWidget['selection'], kind: PlacedWidget['kind'] = 'services') =>
  selectionText({ id: 1, kind, selection }, server, t);

test('says what each placed widget shows', () => {
  assert.equal(text(null), 'All services');
  assert.equal(text(null, 'single'), 'No service chosen');
  assert.equal(text({ scope: 'favorites' }), 'Favorites');
  assert.equal(text({ scope: 'group', id: 7 }), 'Group: Media');
  assert.equal(text({ scope: 'services', ids: [1, 2] }), '2 chosen services');
  assert.equal(text({ scope: 'service', id: 1 }, 'single'), 'Service 1');
});

test('says when the choice no longer exists', () => {
  assert.equal(text({ scope: 'group', id: 8 }), 'Choose again');
  assert.equal(text({ scope: 'service', id: 9 }, 'single'), 'Choose again');
});

const unread = (scope: string) =>
  selectionText({ id: 1, kind: 'single', selection: { scope, id: 9 } }, null, t);

test('does not call a choice gone when there is nothing to look it up in', () => {
  assert.equal(unread('service'), 'A chosen service');
  assert.equal(unread('group'), 'A group');
});

test('lists the widgets the app knows, in the order they were placed', () => {
  const placed = readPlaced(
    JSON.stringify([
      { id: 5, kind: 'single', selection: null },
      { id: 2, kind: 'services', selection: null },
      { id: 3, kind: 'other', selection: null },
    ]),
  );
  assert.deepEqual(
    placed.map((widget) => widget.id),
    [2, 5],
  );
});

test('offers no choice on the network widget', () => {
  assert.equal(text(null, 'network'), 'Connectivity references');
  assert.equal(isConfigurable('network'), false);
  assert.equal(isConfigurable('services'), true);
});
