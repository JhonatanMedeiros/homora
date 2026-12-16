import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createReader } from './reader.ts';

type Server = { id: string };

function setup() {
  let current: Server | null = { id: 'a' };
  const pending: ((answer: string) => void)[] = [];
  const accepted: string[] = [];
  const reader = createReader<Server, string>({
    current: async () => current,
    same: (a, b) => a?.id === b.id,
    ask: () =>
      new Promise((resolve) => {
        pending.push(resolve);
      }),
    accept: (connection, answer) => accepted.push(`${connection.id}:${answer}`),
  });
  return {
    reader,
    pending,
    accepted,
    use(id: string | null) {
      reader.changed();
      current = id ? { id } : null;
    },
  };
}

test('asks the server once for concurrent reads of a pairing', async () => {
  const { reader, pending, accepted } = setup();
  const reads = [reader.read({ id: 'a' }), reader.read({ id: 'a' })];
  assert.equal(pending.length, 1);
  pending[0]!('up');
  assert.deepEqual(await Promise.all(reads), ['up', 'up']);
  assert.deepEqual(accepted, ['a:up']);
  void reader.read({ id: 'a' });
  assert.equal(pending.length, 2);
});

test('drops an answer that arrives after a switch, a removal or a switch away and back', async () => {
  for (const switches of [['b'], [null], ['b', 'a']]) {
    const { reader, pending, accepted, use } = setup();
    const read = reader.read({ id: 'a' });
    for (const id of switches) use(id);
    pending[0]!('late');
    assert.equal(await read, null, String(switches));
    assert.deepEqual(accepted, []);
  }
});

test('does not share a request across a change of connection', async () => {
  const { reader, pending, accepted, use } = setup();
  const before = reader.read({ id: 'a' });
  use('b');
  use('a');
  const after = reader.read({ id: 'a' });
  assert.equal(pending.length, 2);
  pending[0]!('old');
  pending[1]!('new');
  assert.equal(await before, null);
  assert.equal(await after, 'new');
  assert.deepEqual(accepted, ['a:new']);
});
