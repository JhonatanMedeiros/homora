import assert from 'node:assert/strict';
import { test } from 'node:test';
import { catalogs, translator } from '../../i18n/messages.ts';
import { service, status } from './test-status.ts';
import { headline, stateText } from './view.ts';

const t = translator('en-US');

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
  assert.equal(stateText(service(1, { degraded: true }), t, time), 'degraded');
});

test('keeps the same placeholders in both languages', () => {
  const slots = (text: string) => [...(text.match(/\{\w+\}/g) ?? [])].sort();
  for (const [key, text] of Object.entries(catalogs.en))
    assert.deepEqual(slots(catalogs['pt-BR'][key as keyof typeof catalogs.en]), slots(text), key);
});
