import assert from 'node:assert/strict';
import { test } from 'node:test';
import { catalogs, translator } from '../../i18n/messages.ts';
import { service, status } from './test-status.ts';
import { headline, stateText } from './view.ts';

const t = translator('en-US');
const time = () => '10:00';
const slots = (text: string) => [...(text.match(/\{\w+\}/g) ?? [])].sort();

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
  assert.equal(
    stateText(service(1, { status: 'unavailable', downSince: 'x' }), t, time),
    'offline since 10:00',
  );
  assert.equal(
    stateText(service(1, { status: 'unknown', maintenance: true }), t, time),
    'maintenance',
  );
  assert.equal(stateText(service(1, { degraded: true }), t, time), 'degraded');
});

test('keeps the same placeholders in both languages', () => {
  for (const [key, text] of Object.entries(catalogs.en))
    assert.deepEqual(slots(catalogs['pt-BR'][key as keyof typeof catalogs.en]), slots(text), key);
});

test('says a saved state was seen, not that it still holds', () => {
  assert.equal(stateText(service(1), t, time, true), 'Last seen: online');
});
