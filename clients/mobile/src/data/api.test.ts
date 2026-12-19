import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  MAX_RESPONSE_BYTES,
  fetchIncidents,
  fetchServiceDetail,
  fetchStatus,
  normalizeServerUrl,
  identifyAs,
} from './api.ts';

const example = (name: string): unknown =>
  JSON.parse(
    readFileSync(
      new URL(`../../../../packages/device-contract/fixtures/${name}.json`, import.meta.url),
      'utf8',
    ),
  );
const status = example('status');
const connection = { url: 'https://homora.example.com', token: 'hmd_example' };
const answer = (code: number, body: unknown = null) =>
  (async () => new Response(JSON.stringify(body), { status: code })) as typeof fetch;
const failure = async (request: typeof fetch) => {
  const result = await fetchStatus(connection, request);
  return result.ok ? 'ok' : result.failure;
};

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

test('names the app and its version once it is identified', async () => {
  identifyAs('HomoraPhone/0.13.0 (Android)');
  let headers: unknown;
  await fetchStatus(connection, (async (_url: string, init?: RequestInit) => {
    headers = init?.headers;
    return new Response(JSON.stringify(status));
  }) as typeof fetch);
  assert.equal((headers as Record<string, string>)['User-Agent'], 'HomoraPhone/0.13.0 (Android)');
});

test('reads the answer of a current and of an older server', async () => {
  await Promise.all(
    ['status', 'status-v0.8'].map(async (name) => {
      const result = await fetchStatus(connection, answer(200, example(name)));
      assert.ok(result.ok, name);
      assert.equal(result.status.services.length, 4);
    }),
  );
});

test('names each failure', async () => {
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

test('asks for the detail of one service and one period', async () => {
  const detail = example('service-detail');
  let asked = '';
  const request = (async (url: string) => {
    asked = url;
    return new Response(JSON.stringify(detail));
  }) as typeof fetch;
  assert.deepEqual(await fetchServiceDetail(connection, 2, '7d', request), { ok: true, value: detail });
  assert.equal(asked, `${connection.url}/api/device/services/2?range=7d`);
});

test('tells a removed service apart from a server that is not there', async () => {
  assert.deepEqual(await fetchServiceDetail(connection, 2, '24h', answer(404)), {
    ok: false,
    failure: 'not-found',
  });
  assert.deepEqual(await fetchStatus(connection, answer(404)), {
    ok: false,
    failure: 'unreachable',
  });
});

test('asks for outages and maintenance', async () => {
  const incidents = example('incidents');
  assert.deepEqual(await fetchIncidents(connection, answer(200, incidents)), {
    ok: true,
    value: incidents,
  });
  assert.deepEqual(await fetchIncidents(connection, answer(200, { version: 1 })), {
    ok: false,
    failure: 'invalid-answer',
  });
});

test('refuses redirects so the token cannot leak to another origin', async () => {
  let seenRedirect: RequestRedirect | undefined;
  const result = await fetchStatus(connection, ((_url: string, init?: RequestInit) => {
    seenRedirect = init?.redirect;
    return Promise.resolve(
      new Response(null, { status: 302, headers: { Location: 'https://other.example.com' } }),
    );
  }) as typeof fetch);
  assert.equal(seenRedirect, 'error');
  assert.deepEqual(result, { ok: false, failure: 'unreachable' });

  const redirectedResponse = new Response(JSON.stringify(status), { status: 200 });
  Object.defineProperty(redirectedResponse, 'redirected', { value: true });
  assert.deepEqual(
    await fetchStatus(connection, (() => Promise.resolve(redirectedResponse)) as typeof fetch),
    { ok: false, failure: 'unreachable' },
  );
});

test('rejects responses larger than MAX_RESPONSE_BYTES', async () => {
  // Declared Content-Length over the limit.
  const declaredTooLarge = new Response(JSON.stringify(status), {
    status: 200,
    headers: { 'content-length': String(MAX_RESPONSE_BYTES + 1) },
  });
  assert.deepEqual(
    await fetchStatus(connection, (() => Promise.resolve(declaredTooLarge)) as typeof fetch),
    { ok: false, failure: 'invalid-answer' },
  );

  // Streamed body exceeding the limit without a Content-Length header.
  const chunk = new Uint8Array(256 * 1024);
  let sent = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (sent > MAX_RESPONSE_BYTES) {
        controller.close();
        return;
      }
      sent += chunk.byteLength;
      controller.enqueue(chunk);
    },
  });
  assert.deepEqual(
    await fetchStatus(
      connection,
      (() => Promise.resolve(new Response(stream, { status: 200 }))) as typeof fetch,
    ),
    { ok: false, failure: 'invalid-answer' },
  );
});

test('takes a token as revoked only when the server itself says so', async () => {
  const revoked = await fetchStatus(connection, answer(401, { code: 'auth-required' }));
  assert.deepEqual(revoked, { ok: false, failure: 'unauthorized', revoked: true });
  // Something in front of Homora asking for a password is not a revocation.
  for (const body of [null, { code: 'other' }, '<html>'])
    assert.deepEqual(await fetchStatus(connection, answer(401, body)), {
      ok: false,
      failure: 'unauthorized',
    });
});
