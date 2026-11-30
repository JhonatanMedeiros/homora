import assert from 'node:assert/strict';
import { test } from 'node:test';
import { catalogs, translator } from './messages.ts';
import { parseDeviceStatus, type DeviceStatus, type ServiceStatus } from './status.ts';
import { headline, stateText, widgetMessage, widgetProps, WIDGET_ROWS } from './view.ts';

const t = translator('en-US');
const service = (id: number, extra: Partial<ServiceStatus> = {}): ServiceStatus => ({
  id,
  name: `Service ${id}`,
  status: 'available',
  maintenance: false,
  lastCheckedAt: null,
  downSince: null,
  latencyMs: null,
  ...extra,
});
const status = (services: ServiceStatus[]): DeviceStatus => ({
  version: 1,
  generatedAt: '2026-01-01T10:00:00.000Z',
  summary: {
    total: services.length,
    online: services.filter((item) => item.status === 'available').length,
    offline: services.filter((item) => item.status === 'unavailable').length,
    unknown: services.filter((item) => item.status === 'unknown').length,
  },
  services,
});

test('never says all is well while something is unknown', () => {
  assert.equal(headline(status([service(1)]), t), 'All services online');
  assert.equal(
    headline(status([service(1, { status: 'unknown' })]), t),
    'Some services have no status',
  );
  assert.equal(headline(status([service(1, { status: 'unavailable' })]), t), '1 service offline');
  assert.equal(headline(status([]), t), 'No services yet');
});

test('says the state in words', () => {
  const time = () => '10:00';
  assert.equal(
    stateText(service(1, { status: 'unavailable', downSince: 'x' }), t, time),
    'offline since 10:00',
  );
  assert.equal(
    stateText(service(1, { status: 'unknown', maintenance: true }), t, time),
    'maintenance',
  );
});

test('limits the widget rows and counts the hidden ones', () => {
  const props = widgetProps(
    status(Array.from({ length: 6 }, (_, index) => service(index + 1))),
    t,
    () => '10:00',
  );
  assert.equal(props.rows.length, WIDGET_ROWS);
  assert.equal(props.more, '+ 2 more');
  assert.equal(props.online, '6/6');
  assert.equal(props.palette?.card, '#181513');
  assert.equal(props.palette?.ok, '#56d089');
});

test('drops old numbers when a refresh fails', () => {
  const props = widgetMessage('Could not reach the server.', '10:00', t);
  assert.deepEqual([props.online, props.offline, props.rows], ['–', '–', []]);
  assert.equal(props.palette?.down, '#ff645f');
});

test('rejects answers that are not the contract', () => {
  assert.equal(parseDeviceStatus({ ...status([]), version: 2 }), null);
  assert.equal(parseDeviceStatus({ ...status([]), services: [{ id: 1 }] }), null);
  assert.ok(parseDeviceStatus(status([service(1)])));
});

test('keeps the same placeholders in both languages', () => {
  const slots = (text: string) => (text.match(/\{\w+\}/g) ?? []).toSorted();
  for (const [key, text] of Object.entries(catalogs.en))
    assert.deepEqual(slots(catalogs['pt-BR'][key as keyof typeof catalogs.en]), slots(text), key);
});
