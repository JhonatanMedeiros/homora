import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bindReview, decideReview, reviewCapability } from './review-api';
import type { Connection } from './api';

const connection: Connection = { id: 'phone-1', url: 'https://homora.example.test', token: `hmd_${'a'.repeat(43)}` };
const reviewToken = `hmr_${'b'.repeat(43)}`;
const unauthorized: typeof fetch = async () => new Response('', { status: 401 });

test('binds only over a redirect-rejecting request and keeps both tokens out of the URL', async () => {
  let url = '';
  let init: RequestInit | undefined;
  const transport: typeof fetch = async (input, options) => {
    url = String(input);
    init = options;
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };
  assert.deepEqual(await bindReview(connection, reviewToken, transport), { ok: true, value: true });
  assert.equal(init?.redirect, 'error');
  assert.equal(url, 'https://homora.example.test/api/phone-review/bind');
  assert.equal(url.includes(reviewToken), false);
  assert.equal(url.includes(connection.token), false);
});

test('treats an old server as unsupported without declaring the credential revoked', async () => {
  assert.deepEqual(await reviewCapability(connection, unauthorized), { ok: false, failure: 'unsupported' });
});

test('reports an uncertain decision without repeating it', async () => {
  let calls = 0;
  const transport: typeof fetch = async () => { calls++; throw new Error('offline'); };
  assert.deepEqual(await decideReview(connection, reviewToken, 'a'.repeat(32), 'b'.repeat(64), true, transport), { ok: false, failure: 'unreachable' });
  assert.equal(calls, 1);
});
