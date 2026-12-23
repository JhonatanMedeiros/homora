import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parsePreferences, THEMES } from './preference-values.ts';

const all = { kind: 'all' };

test('keeps a stored theme and widget choice', () => {
  for (const theme of THEMES)
    assert.deepEqual(parsePreferences(JSON.stringify({ theme })), {
      theme,
      widgets: all,
      notifications: 'off',
      proposalNotifications: false,
      proposalNotificationsVersion: 0,
      discreet: false,
      offlineHistory: true,
      servicesView: 'list',
    });
  for (const widgets of [all, { kind: 'favorites' }, { kind: 'group', id: 3 }])
    assert.deepEqual(parsePreferences(JSON.stringify({ widgets })).widgets, widgets);
});

test('keeps a notification choice, off until chosen', () => {
  for (const notifications of ['off', 'all', 'favorites'])
    assert.equal(
      parsePreferences(JSON.stringify({ notifications })).notifications,
      notifications,
    );
  assert.equal(parsePreferences('{"notifications":"yes"}').notifications, 'off');
});

test('follows the system and shows everything without a readable choice', () => {
  for (const text of [null, '', '{', 'null', '{"theme":"blue","widgets":{"kind":"group"}}'])
    assert.deepEqual(
      parsePreferences(text),
      {
        theme: 'system',
        widgets: all,
        notifications: 'off',
        proposalNotifications: false,
        proposalNotificationsVersion: 0,
        discreet: false,
        offlineHistory: true,
        servicesView: 'list',
      },
      String(text),
    );
});

test('keeps history offline unless it was turned off', () => {
  assert.equal(parsePreferences('{"offlineHistory":false}').offlineHistory, false);
  assert.equal(parsePreferences('{"offlineHistory":"no"}').offlineHistory, true);
});

test('lists the services until a grid is chosen', () => {
  assert.equal(parsePreferences('{"servicesView":"grid"}').servicesView, 'grid');
  assert.equal(parsePreferences('{"servicesView":"cards"}').servicesView, 'list');
});
