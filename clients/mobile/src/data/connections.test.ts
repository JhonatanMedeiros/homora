import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addConnection,
  canAddServer,
  MAX_SERVERS,
  parseConnections,
  removeConnection,
  renameConnection,
  sameConnection,
  selectConnection,
  serializeConnections,
  serverName,
} from './connections.ts';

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

const other = { url: 'https://lab.example.com:8443', token: 'hmd_lab' };
const urls = (list: { url: string }[]) => list.map((item) => item.url);

test('puts an added or chosen server in use', () => {
  const both = addConnection([connection], other);
  assert.deepEqual(urls(both), [other.url, connection.url]);
  assert.deepEqual(urls(selectConnection(both, connection.url)), [connection.url, other.url]);
  assert.deepEqual(removeConnection(both, other.url), [connection]);
});

test('replaces the token of a known address and keeps its name', () => {
  const renamed = renameConnection([connection], connection.url, '  Home  ');
  assert.deepEqual(addConnection(renamed, { ...connection, token: 'hmd_new' }), [
    { url: connection.url, token: 'hmd_new', name: 'Home' },
  ]);
});

test('names a server by its host until a name is chosen', () => {
  assert.equal(serverName(other), 'lab.example.com:8443');
  const [named] = renameConnection([other], other.url, 'x'.repeat(60));
  assert.equal(serverName(named!).length, 40);
  assert.deepEqual(renameConnection([named!], other.url, ' '), [other]);
  assert.deepEqual(parseConnections(serializeConnections([named!])), [named]);
});

test('keeps a bounded list', () => {
  let list = [connection];
  for (let index = 1; index < MAX_SERVERS; index++)
    list = addConnection(list, { url: `https://${index}.example.com`, token: 'hmd_x' });
  assert.equal(canAddServer(list), false);
  assert.equal(canAddServer(list.slice(1)), true);
});
