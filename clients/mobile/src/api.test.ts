import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fetchStatus, isTokenShaped, normalizeServerUrl } from './api.ts';

const status = {
  version: 1,
  generatedAt: '2026-01-01T00:00:00.000Z',
  summary: { total: 0, online: 0, offline: 0, unknown: 0 },
  services: [],
};
const connection = { url: 'https://homora.example.com', token: 'hmd_example' };
const answer = (code: number, body: unknown = null) =>
  (async () => new Response(JSON.stringify(body), { status: code })) as typeof fetch;

test('accepts HTTPS addresses and completes a bare host', () => {
  assert.equal(normalizeServerUrl(' homora.example.com/ ', false), connection.url);
  assert.equal(
    normalizeServerUrl('https://example.com:8443/homora/', false),
    'https://example.com:8443/homora',
  );
});

test('refuses plain HTTP, except to the local host in development', () => {
  assert.equal(normalizeServerUrl('http://homora.example.com', true), null);
  assert.equal(normalizeServerUrl('http://10.0.2.2:5173', false), null);
  assert.equal(normalizeServerUrl('http://10.0.2.2:5173', true), 'http://10.0.2.2:5173');
});

test('refuses addresses that carry credentials, a query or another scheme', () => {
  for (const input of [
    '',
    'ftp://example.com',
    'https://user:pass@example.com',
    'https://example.com/?a=1',
    'https://example.com/#x',
    'https://',
  ])
    assert.equal(normalizeServerUrl(input, true), null, input);
});

test('recognizes a device token', () => {
  assert.equal(isTokenShaped(`hmd_${'a'.repeat(43)}`), true);
  assert.equal(isTokenShaped('hmd_short'), false);
});

test('sends the token only in the Authorization header', async () => {
  let seen: [string, RequestInit | undefined] | undefined;
  const result = await fetchStatus(connection, (async (url: string, init?: RequestInit) => {
    seen = [url, init];
    return new Response(JSON.stringify(status));
  }) as typeof fetch);
  assert.equal(result.ok, true);
  assert.ok(seen);
  const [url, init] = seen;
  assert.equal(url, 'https://homora.example.com/api/device/status');
  assert.deepEqual(init?.headers, {
    Accept: 'application/json',
    Authorization: 'Bearer hmd_example',
  });
});

test('names each failure', async () => {
  const failure = async (request: typeof fetch) => {
    const result = await fetchStatus(connection, request);
    return result.ok ? 'ok' : result.failure;
  };
  assert.equal(await failure(answer(401)), 'unauthorized');
  assert.equal(await failure(answer(429)), 'rate-limited');
  assert.equal(await failure(answer(502)), 'unreachable');
  assert.equal(await failure(answer(200, { version: 2 })), 'invalid-answer');
  assert.equal(
    await failure((async () => {
      throw new TypeError('offline');
    }) as typeof fetch),
    'unreachable',
  );
});
