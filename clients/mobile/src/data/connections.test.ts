import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseConnections, sameConnection, serializeConnections } from './connections.ts';

const connection = { url: 'https://homora.example.com', token: 'hmd_example' };

test('keeps the connection stored by version 0.8', () => {
  assert.deepEqual(parseConnections(JSON.stringify(connection)), [connection]);
});

test('reads back what it stores', () => {
  assert.deepEqual(parseConnections(serializeConnections([connection])), [connection]);
});

test('asks to connect again when the entry cannot be read', () => {
  for (const text of [null, '', 'null', '{', '[]', '{"url":1}', '{"connections":"x"}'])
    assert.deepEqual(parseConnections(text), [], String(text));
});

test('tells connections apart by address and token', () => {
  assert.equal(sameConnection({ ...connection }, connection), true);
  assert.equal(sameConnection({ ...connection, token: 'hmd_other' }, connection), false);
  assert.equal(sameConnection(null, connection), false);
});
