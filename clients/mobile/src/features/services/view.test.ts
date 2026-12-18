import assert from 'node:assert/strict';
import { test } from 'node:test';
import { catalogs, translator } from '../../i18n/messages.ts';
import { service, status } from './test-status.ts';
import { balancedWidth, greeting, headline, pillText, stateText } from './view.ts';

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

test('greets by the hour of the day', () => {
  assert.equal(greeting(8, t), 'Good morning');
  assert.equal(greeting(14, t), 'Good afternoon');
  assert.equal(greeting(21, t), 'Good evening');
  assert.equal(greeting(3, t), 'Good evening');
});

test('a pill says how fast an online service answers, and the state of the others', () => {
  assert.equal(pillText(service(1, { latencyMs: 42 }), t), '42 ms');
  assert.equal(pillText(service(1, { latencyMs: 900, degraded: true }), t), '900 ms');
  assert.equal(pillText(service(1), t), 'online');
  assert.equal(pillText(service(1, { status: 'unavailable', latencyMs: 5 }), t), 'offline');
  assert.equal(pillText(service(1, { status: 'unknown', maintenance: true }), t), 'maintenance');
});

test('splits the windows into even rows instead of leaving one alone', () => {
  // 19 fit in a row of 340; 20 windows become two rows of 10.
  assert.equal(balancedWidth(20, 340, 14, 4), 10 * 18 - 4);
  assert.equal(balancedWidth(12, 340, 14, 4), 12 * 18 - 4);
  assert.equal(balancedWidth(39, 340, 14, 4), 13 * 18 - 4);
});
