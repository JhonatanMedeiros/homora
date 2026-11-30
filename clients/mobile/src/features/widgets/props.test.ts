import assert from 'node:assert/strict';
import { test } from 'node:test';
import { translator } from '../../i18n/messages.ts';
import { service, status } from '../services/test-status.ts';
import { widgetMessage, widgetProps, WIDGET_ROWS, type WidgetChoices } from './props.ts';

const t = translator('en-US');
const choices = (extra: Partial<WidgetChoices> = {}): WidgetChoices => ({
  theme: 'system',
  scope: { kind: 'all' },
  favorites: new Set(),
  ...extra,
});

test('limits the widget rows and counts the hidden ones', () => {
  const props = widgetProps(
    status(Array.from({ length: 6 }, (_, index) => service(index + 1))),
    t,
    () => '10:00',
    choices(),
  );
  assert.equal(props.rows.length, WIDGET_ROWS);
  assert.equal(props.more, '+ 2 more');
  assert.equal(props.online, '6/6');
});

test('carries both palettes and the chosen theme', () => {
  const props = widgetMessage('Open Homora', '', t, 'light');
  assert.equal(props.theme, 'light');
  assert.equal(props.palettes.dark.card, '#181513');
  assert.equal(props.palettes.light.card, '#ffffff');
  assert.notEqual(props.palettes.light.ok, props.palettes.dark.ok);
});

test('drops old numbers when a refresh fails', () => {
  const props = widgetMessage('Could not reach the server.', '10:00', t, 'system');
  assert.deepEqual([props.online, props.offline, props.rows], ['–', '–', []]);
});

const home = status(
  [service(1, { groupId: 7, status: 'unavailable' }), service(2, { groupId: 7 }), service(3)],
  { groups: [{ id: 7, name: 'Media' }] },
);
const shown = (extra: Partial<WidgetChoices>) => {
  const props = widgetProps(home, t, () => '10:00', choices(extra));
  return [props.title, props.online, props.offline, props.rows.map((row) => row.name)];
};

test('shows and counts only the chosen group or favorites', () => {
  assert.deepEqual(shown({ scope: { kind: 'group', id: 7 } }), [
    'Media',
    '1/2',
    '1',
    ['Service 1', 'Service 2'],
  ]);
  assert.deepEqual(shown({ scope: { kind: 'favorites' }, favorites: new Set([3]) }), [
    'Favorites',
    '1/1',
    '0',
    ['Service 3'],
  ]);
  assert.equal(shown({ scope: { kind: 'group', id: 99 } })[1], '2/3');
  const none = widgetProps(home, t, () => '10:00', choices({ scope: { kind: 'favorites' } }));
  assert.equal(none.message, 'No favorites yet');
});

test('links the widget to the app and each row to its service', () => {
  const props = widgetProps(home, t, () => '10:00', choices());
  assert.equal(props.link, 'open:homora://');
  assert.equal(props.rows[2]?.link, 'open:homora://service/3');
  assert.equal(widgetMessage('x', '', t, 'system').link, 'open:homora://');
});
