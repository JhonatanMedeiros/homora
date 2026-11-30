import assert from 'node:assert/strict';
import { test } from 'node:test';
import { translator } from '../../i18n/messages.ts';
import type { DeviceServiceStatus, DeviceStatus } from '@homora/device-contract';
import { widgetMessage, widgetProps, WIDGET_ROWS } from './props.ts';

const t = translator('en-US');
const service = (id: number, extra: Partial<DeviceServiceStatus> = {}): DeviceServiceStatus => ({
  id,
  name: `Service ${id}`,
  status: 'available',
  maintenance: false,
  lastCheckedAt: null,
  downSince: null,
  latencyMs: null,
  degraded: false,
  groupId: null,
  position: 0,
  pinned: false,
  pinnedPosition: null,
  icon: '',
  url: null,
  links: [],
  ...extra,
});
const status = (services: DeviceServiceStatus[]): DeviceStatus => ({
  version: 1,
  generatedAt: '2026-01-01T10:00:00.000Z',
  features: [],
  groups: [],
  summary: {
    total: services.length,
    online: services.filter((item) => item.status === 'available').length,
    offline: services.filter((item) => item.status === 'unavailable').length,
    unknown: services.filter((item) => item.status === 'unknown').length,
    degraded: 0,
  },
  services,
});

test('limits the widget rows and counts the hidden ones', () => {
  const props = widgetProps(
    status(Array.from({ length: 6 }, (_, index) => service(index + 1))),
    t,
    () => '10:00',
    'system',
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
