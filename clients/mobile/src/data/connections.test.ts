import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addConnection,
  canAddServer,
  identify,
  MAX_SERVERS,
  parseConnections,
  removeConnection,
  renameConnection,
  sameConnection,
  selectConnection,
  serializeConnections,
  serverName,
} from './connections.ts';

const connection = { url: 'https://homora.example.com', token: 'hmd_example', id: 'one' };
const next = () => 'new';

test('keeps the connection stored by version 0.8 and gives it an id once', () => {
  const stored = { url: connection.url, token: connection.token };
  const parsed = parseConnections(JSON.stringify(stored));
  assert.deepEqual(parsed, [stored]);
  const identified = identify(parsed, next);
  assert.deepEqual(identified.connections, [{ ...stored, id: 'new' }]);
  assert.deepEqual(identified.added, identified.connections);
  const again = identify(parseConnections(serializeConnections(identified.connections)), () => 'x');
  assert.deepEqual(again, { connections: identified.connections, added: [] });
});

test('reads back what it stores', () => {
  assert.deepEqual(parseConnections(serializeConnections([connection])), [connection]);
});

test('does not serialize fields outside the read-only connection', () => {
  const reviewToken = `hmr_${'a'.repeat(43)}`;
  const unexpected = { ...connection, reviewToken };
  const stored = serializeConnections([unexpected]);
  assert.equal(stored.includes(reviewToken), false);
  assert.deepEqual(parseConnections(stored), [connection]);
});

test('asks to connect again when the entry cannot be read', () => {
  for (const text of [null, '', 'null', '{', '[]', '{"url":1}', '{"connections":"x"}'])
    assert.deepEqual(parseConnections(text), [], String(text));
});

test('tells connections apart by pairing, address and token', () => {
  assert.equal(sameConnection({ ...connection }, connection), true);
  assert.equal(sameConnection({ ...connection, id: 'two' }, connection), false);
  assert.equal(sameConnection({ ...connection, token: 'hmd_other' }, connection), false);
  assert.equal(sameConnection(null, connection), false);
});

const other = { url: 'https://lab.example.com:8443', token: 'hmd_lab', id: 'lab' };
const urls = (list: { url: string }[]) => list.map((item) => item.url);

test('puts an added or chosen server in use', () => {
  const both = addConnection([connection], { url: other.url, token: other.token }, () => 'lab');
  assert.deepEqual(urls(both), [other.url, connection.url]);
  assert.deepEqual(urls(selectConnection(both, connection.url)), [connection.url, other.url]);
  assert.deepEqual(removeConnection(both, other.url), [connection]);
});

test('keeps the pairing of the same token, and starts another with a new one', () => {
  const renamed = renameConnection([connection], connection.url, '  Home  ');
  const { url, token } = connection;
  assert.deepEqual(addConnection(renamed, { url, token }, next), [
    { url, token, id: 'one', name: 'Home' },
  ]);
  // The address may now be another installation, whose ids mean something else.
  assert.deepEqual(addConnection(renamed, { url, token: 'hmd_new' }, next), [
    { url, token: 'hmd_new', id: 'new', name: 'Home' },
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
    list = addConnection(list, { url: `https://${index}.example.com`, token: 'hmd_x' }, next);
  assert.equal(canAddServer(list), false);
  assert.equal(canAddServer(list.slice(1)), true);
});
