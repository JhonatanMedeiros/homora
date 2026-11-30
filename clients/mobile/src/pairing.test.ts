import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parsePairing } from './pairing.ts';

const token = `hmd_${'a'.repeat(32)}`;
const code = (fields: object) =>
  JSON.stringify({ homora: 1, url: 'https://homora.example.com', token, ...fields });

test('reads the address and token of a pairing code', () => {
  // Written as the server writes it (packages/device-contract/src/contract.test.ts).
  const text = `{"homora":1,"url":"https://homora.example.com","token":"${token}"}`;
  assert.deepEqual(parsePairing(text, false), { url: 'https://homora.example.com', token });
});

test('refuses codes that are not a pairing code of this version', () => {
  for (const text of [
    '',
    'https://homora.example.com',
    'null',
    '[]',
    code({ homora: 2 }),
    code({ url: 1 }),
    code({ token: undefined }),
    code({ token: 'hmd_short' }),
  ])
    assert.equal(parsePairing(text, false), null, text);
});

test('refuses plain HTTP outside development builds', () => {
  assert.equal(parsePairing(code({ url: 'http://homora.example.com' }), true), null);
  assert.equal(parsePairing(code({ url: 'http://localhost:5173' }), false), null);
  assert.ok(parsePairing(code({ url: 'http://localhost:5173' }), true));
});
