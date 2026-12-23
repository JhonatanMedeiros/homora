import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { PendingReview } from '@homora/device-contract';
import { createProposalPoll, proposalNotice } from './proposal-poll';

const item = (id: string): PendingReview => ({
  id: id.repeat(32),
  author: 'Agent',
  expiresAt: 500,
  supported: true,
  state: 'pending',
});

test('notification data carries only the opaque route and identifiers', () => {
  const notice = proposalNotice('pairing-1', 'a'.repeat(32), 'New proposal', 'Open Homora');
  assert.deepEqual(notice.content.data, {
    route: 'proposal',
    pairing: 'pairing-1',
    proposalId: 'a'.repeat(32),
  });
  assert.equal(notice.identifier, `proposal-pairing-1-${'a'.repeat(32)}`);
});

test('records the first successful look and schedules each later valid item once', async () => {
  let text: string | null = null;
  let items = [item('a')];
  const sent: string[] = [];
  const poll = createProposalPoll({
    read: () => text,
    write: (_pairing, value) => {
      text = value;
    },
    current: async () => true,
    load: async () => items,
    schedule: async (_pairing, id) => {
      sent.push(id);
      return true;
    },
    now: () => 100,
  });
  await poll('pairing');
  assert.deepEqual(sent, []);
  items = [item('a'), item('b'), { ...item('c'), expiresAt: 99 }, { ...item('d'), state: 'stale' }];
  await Promise.all([poll('pairing'), poll('pairing')]);
  await poll('pairing');
  assert.deepEqual(sent, ['b'.repeat(32)]);
});

test('retries only a failed schedule and stops after switching pairings', async () => {
  let text: string | null = JSON.stringify({ pairing: 'one', ids: [] });
  let current = true;
  let fail = true;
  const sent: string[] = [];
  const poll = createProposalPoll({
    read: () => text,
    write: (_pairing, value) => {
      text = value;
    },
    current: async () => current,
    load: async () => [item('a'), item('b')],
    schedule: async (_pairing, id) => {
      if (fail) throw new Error('failed');
      sent.push(id);
      current = false;
      return true;
    },
    now: () => 100,
  });
  await assert.rejects(poll('one'), /failed/);
  assert.deepEqual(JSON.parse(text ?? 'null'), { pairing: 'one', ids: [] });
  fail = false;
  await poll('one');
  assert.deepEqual(sent, ['a'.repeat(32)]);
  assert.deepEqual(JSON.parse(text ?? 'null'), { pairing: 'one', ids: ['a'.repeat(32)] });
});
