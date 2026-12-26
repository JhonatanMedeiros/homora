import http from 'node:http';
import https from 'node:https';
import { afterEach, expect, it, vi } from 'vitest';
import * as networkPolicy from './network-policy.js';
import { getAuthorizedJson, getAuthorizedResponse } from './network-request.js';

/** Node HTTP messages are event emitters. The fake is an EventTarget with that same `on`/`emit` shape. */
class NodeEvents extends EventTarget {
  on(type: string, listener: (...args: never[]) => void) {
    this.addEventListener(type, (event) => {
      listener(...((event as CustomEvent<never[]>).detail ?? []));
    });
    return this;
  }

  emit(type: string, ...args: unknown[]) {
    this.dispatchEvent(new CustomEvent(type, { detail: args }));
  }
}

afterEach(() => vi.restoreAllMocks());
it('keeps TLS verification enabled by default even for private addresses', async () => {
  vi.spyOn(networkPolicy, 'authorizeDestination').mockResolvedValue({
    url: new URL('https://service.test/'),
    address: { address: '10.0.0.4', family: 4 },
  });
  const req = Object.assign(new NodeEvents(), { destroy: vi.fn<() => void>() });
  const res = Object.assign(new NodeEvents(), { statusCode: 200, destroy: vi.fn<() => void>() });
  const spy = vi.spyOn(https, 'get').mockImplementation((...args: unknown[]) => {
    queueMicrotask(() => {
      (args[2] as (response: typeof res) => void)(res);
      res.emit('end');
      req.emit('close');
    });
    return req as unknown as ReturnType<typeof https.get>;
  });
  await getAuthorizedResponse('https://service.test/', {
    origins: ['https://service.test'],
    allowPrivate: true,
  });
  expect(
    (spy.mock.calls[0][1] as { rejectUnauthorized?: boolean }).rejectUnauthorized,
  ).toBeUndefined();
});
it.each([
  ['10.0.0.4', true, true],
  ['8.8.8.8', true, false],
  ['10.0.0.4', false, false],
])(
  'applies private CA only to an authorized private address (%s, %s)',
  async (address, allowPrivate, expected) => {
    vi.spyOn(networkPolicy, 'authorizeDestination').mockResolvedValue({
      url: new URL('https://service.test/'),
      address: { address, family: 4 },
    });
    const req = Object.assign(new NodeEvents(), { destroy: vi.fn<() => void>() });
    const res = Object.assign(new NodeEvents(), { statusCode: 200, destroy: vi.fn<() => void>() });
    const spy = vi.spyOn(https, 'get').mockImplementation((...args: unknown[]) => {
      queueMicrotask(() => {
        (args[2] as (response: typeof res) => void)(res);
        res.emit('end');
        req.emit('close');
      });
      return req as unknown as ReturnType<typeof https.get>;
    });
    await getAuthorizedResponse(
      'https://service.test/',
      { origins: ['https://service.test'], allowPrivate },
      { privateCa: 'test-ca', privateInsecureTls: true },
    );
    const options = spy.mock.calls[0][1] as { ca?: string[]; rejectUnauthorized?: boolean };
    expect(options.ca?.includes('test-ca') ?? false).toBe(expected);
    expect(options.rejectUnauthorized === false).toBe(expected);
  },
);
it.each([
  ['beside the public roots by default', undefined, true],
  ['alone when the caller asks for it', true, false],
])('trusts an attached CA %s', async (_label, exclusiveCa, publicRoots) => {
  vi.spyOn(networkPolicy, 'authorizeDestination').mockResolvedValue({
    url: new URL('https://service.test/'),
    address: { address: '10.0.0.4', family: 4 },
  });
  const req = Object.assign(new NodeEvents(), { destroy: vi.fn<() => void>() });
  const res = Object.assign(new NodeEvents(), { statusCode: 200, destroy: vi.fn<() => void>() });
  const spy = vi.spyOn(https, 'get').mockImplementation((...args: unknown[]) => {
    queueMicrotask(() => {
      (args[2] as (response: typeof res) => void)(res);
      res.emit('end');
      req.emit('close');
    });
    return req as unknown as ReturnType<typeof https.get>;
  });
  await getAuthorizedResponse(
    'https://service.test/',
    { origins: ['https://service.test'], allowPrivate: true },
    { ca: 'test-ca', exclusiveCa },
  );
  const { ca, rejectUnauthorized } = spy.mock.calls[0][1] as {
    ca?: string[];
    rejectUnauthorized?: boolean;
  };
  expect(ca).toContain('test-ca');
  expect(ca!.length > 1).toBe(publicRoots);
  expect(rejectUnauthorized).toBeUndefined();
});
it('pins validated address and preserves original URL for Host and TLS', async () => {
  vi.spyOn(networkPolicy, 'authorizeDestination').mockResolvedValue({
    url: new URL('http://service.test/data'),
    address: { address: '10.0.0.4', family: 4 },
  });
  const req = Object.assign(new NodeEvents(), { destroy: vi.fn<() => void>() });
  const res = Object.assign(new NodeEvents(), { statusCode: 200, destroy: vi.fn<() => void>() });
  const spy = vi.spyOn(http, 'get').mockImplementation((...args: unknown[]) => {
    queueMicrotask(() => {
      (args[2] as (response: typeof res) => void)(res);
      res.emit('data', Buffer.from('{"ok":true}'));
      res.emit('end');
      req.emit('close');
    });
    return req as unknown as ReturnType<typeof http.get>;
  });
  await expect(
    getAuthorizedJson('http://service.test/data', {
      origins: ['http://service.test'],
      allowPrivate: true,
    }),
  ).resolves.toEqual({ ok: true });
  expect(String(spy.mock.calls[0][0])).toBe('http://service.test/data');
  const options = spy.mock.calls[0][1] as {
    agent: boolean;
    lookup: (
      host: string,
      options: { all: boolean },
      callback: (...args: unknown[]) => void,
    ) => void;
  };
  expect(options.agent).toBe(false);
  const callback = vi.fn<(...args: unknown[]) => void>();
  options.lookup('service.test', { all: false }, callback);
  expect(callback).toHaveBeenCalledWith(null, '10.0.0.4', 4);
});

it('prevents credentials over HTTP and arbitrary headers', async () => {
  const authorize = vi.spyOn(networkPolicy, 'authorizeDestination').mockResolvedValue({
    url: new URL('http://service.test/data'),
    address: { address: '10.0.0.4', family: 4 },
  });
  const policy = { origins: ['http://service.test'], allowPrivate: true };
  const spy = vi.spyOn(http, 'get');
  await expect(
    getAuthorizedResponse('http://service.test/data', policy, {
      headers: { authorization: 'Bearer token' },
    }),
  ).rejects.toThrow('HTTPS');
  await expect(
    getAuthorizedResponse('http://service.test/data', policy, {
      headers: { 'x-ftl-sid': 'session' },
    }),
  ).rejects.toThrow('HTTPS');
  await expect(
    getAuthorizedResponse('http://service.test/data', policy, { headers: { Host: 'example.com' } }),
  ).rejects.toThrow('headers');
  expect(spy).not.toHaveBeenCalled();
  expect(authorize).toHaveBeenCalledTimes(2);
});

it('rejects a credential-bearing POST body over HTTP before opening a socket', async () => {
  vi.spyOn(networkPolicy, 'authorizeDestination').mockResolvedValue({
    url: new URL('http://service.test/auth'),
    address: { address: '10.0.0.4', family: 4 },
  });
  const request = vi.spyOn(http, 'request');
  await expect(
    getAuthorizedResponse(
      'http://service.test/auth',
      { origins: ['http://service.test'], allowPrivate: true },
      { jsonBody: '{"password":"test"}', sensitiveBody: true },
    ),
  ).rejects.toThrow('HTTPS');
  expect(request).not.toHaveBeenCalled();
});

it('returns sanitized status code without propagating remote error body', async () => {
  vi.spyOn(networkPolicy, 'authorizeDestination').mockResolvedValue({
    url: new URL('http://service.test/data'),
    address: { address: '10.0.0.4', family: 4 },
  });
  const req = Object.assign(new NodeEvents(), { destroy: vi.fn<() => void>() });
  const res = Object.assign(new NodeEvents(), { statusCode: 401, destroy: vi.fn<() => void>() });
  vi.spyOn(http, 'get').mockImplementation((...args: unknown[]) => {
    queueMicrotask(() => {
      (args[2] as (response: typeof res) => void)(res);
      req.emit('close');
    });
    return req as unknown as ReturnType<typeof http.get>;
  });
  await expect(
    getAuthorizedResponse('http://service.test/data', {
      origins: ['http://service.test'],
      allowPrivate: true,
    }),
  ).resolves.toEqual({ status: 401, body: '' });
});

it('rejects redirects without following destination', async () => {
  vi.spyOn(networkPolicy, 'authorizeDestination').mockResolvedValue({
    url: new URL('http://service.test/data'),
    address: { address: '10.0.0.4', family: 4 },
  });
  const req = Object.assign(new NodeEvents(), { destroy: vi.fn<() => void>() });
  const res = Object.assign(new NodeEvents(), { statusCode: 302, destroy: vi.fn<() => void>() });
  const spy = vi.spyOn(http, 'get').mockImplementation((...args: unknown[]) => {
    queueMicrotask(() => {
      (args[2] as (response: typeof res) => void)(res);
      req.emit('close');
    });
    return req as unknown as ReturnType<typeof http.get>;
  });
  await expect(
    getAuthorizedJson('http://service.test/data', {
      origins: ['http://service.test'],
      allowPrivate: true,
    }),
  ).rejects.toThrow('HTTP 302');
  expect(spy).toHaveBeenCalledTimes(1);
  expect(res.destroy).toHaveBeenCalled();
});

it('reports 3xx status code only when requested, without following redirect', async () => {
  vi.spyOn(networkPolicy, 'authorizeDestination').mockResolvedValue({
    url: new URL('http://service.test/'),
    address: { address: '10.0.0.4', family: 4 },
  });
  const req = Object.assign(new NodeEvents(), { destroy: vi.fn<() => void>() });
  const res = Object.assign(new NodeEvents(), { statusCode: 302, destroy: vi.fn<() => void>() });
  const spy = vi.spyOn(http, 'get').mockImplementation((...args: unknown[]) => {
    queueMicrotask(() => {
      (args[2] as (response: typeof res) => void)(res);
      req.emit('close');
    });
    return req as unknown as ReturnType<typeof http.get>;
  });
  const policy = { origins: ['http://service.test'], allowPrivate: true };
  await expect(
    getAuthorizedResponse('http://service.test/', policy, { reportRedirect: true }),
  ).resolves.toEqual({ status: 302, body: '' });
  await expect(getAuthorizedResponse('http://service.test/', policy)).rejects.toThrow('302');
  expect(spy).toHaveBeenCalledTimes(2);
});

it('sends JSON with the pinned address and does not follow redirects', async () => {
  vi.spyOn(networkPolicy, 'authorizeDestination').mockResolvedValue({
    url: new URL('http://service.test/hook'),
    address: { address: '10.0.0.4', family: 4 },
  });
  const req = Object.assign(new NodeEvents(), {
    destroy: vi.fn<() => void>(),
    end: vi.fn<(body?: string) => void>(),
  });
  const res = Object.assign(new NodeEvents(), { statusCode: 302, destroy: vi.fn<() => void>() });
  const spy = vi.spyOn(http, 'request').mockImplementation((...args: unknown[]) => {
    queueMicrotask(() => {
      (args[2] as (response: typeof res) => void)(res);
      req.emit('close');
    });
    return req as unknown as ReturnType<typeof http.request>;
  });
  await expect(
    getAuthorizedResponse(
      'http://service.test/hook',
      { origins: ['http://service.test'], allowPrivate: true },
      { jsonBody: '{"event":"down"}' },
    ),
  ).rejects.toThrow('redirect not allowed');
  expect(spy).toHaveBeenCalledTimes(1);
  expect(req.end).toHaveBeenCalledWith('{"event":"down"}');
  expect(res.destroy).toHaveBeenCalled();
  const options = spy.mock.calls[0][1] as {
    method: string;
    lookup: (
      host: string,
      options: { all: boolean },
      callback: (...args: unknown[]) => void,
    ) => void;
  };
  expect(options.method).toBe('POST');
  const callback = vi.fn<(...args: unknown[]) => void>();
  options.lookup('service.test', { all: false }, callback);
  expect(callback).toHaveBeenCalledWith(null, '10.0.0.4', 4);
});

function respondWith(statusCode: number, headers: Record<string, string>) {
  vi.spyOn(networkPolicy, 'authorizeDestination').mockResolvedValue({
    url: new URL('http://service.test/data'),
    address: { address: '10.0.0.4', family: 4 },
  });
  const req = Object.assign(new NodeEvents(), { destroy: vi.fn<() => void>() });
  const res = Object.assign(new NodeEvents(), {
    statusCode,
    headers,
    destroy: vi.fn<() => void>(),
  });
  vi.spyOn(http, 'get').mockImplementation((...args: unknown[]) => {
    queueMicrotask(() => {
      (args[2] as (response: typeof res) => void)(res);
      req.emit('close');
    });
    return req as unknown as ReturnType<typeof http.get>;
  });
}
const policy = { origins: ['http://service.test'], allowPrivate: true };

const readRetry = async (header: string) => {
  vi.restoreAllMocks();
  respondWith(429, { 'retry-after': header });
  const response = await getAuthorizedResponse('http://service.test/data', policy);
  expect(response.status).toBe(429);
  return response.retryAfterSeconds;
};

it('exposes Retry-After seconds of a 429, clamped, and ignores invalid values', async () => {
  expect(await readRetry('30')).toBe(30);
  expect(await readRetry('0')).toBe(1);
  expect(await readRetry('99999')).toBe(3600);
  expect(await readRetry(' 5 ')).toBe(5);
  expect(await readRetry('Wed, 21 Oct 2026 07:28:00 GMT')).toBeUndefined();
  expect(await readRetry('1.5')).toBeUndefined();
  expect(await readRetry('-3')).toBeUndefined();
  expect(await readRetry('')).toBeUndefined();
});

it('does not expose Retry-After for other statuses and still rejects extra request headers', async () => {
  respondWith(503, { 'retry-after': '30' });
  const response = await getAuthorizedResponse('http://service.test/data', policy);
  expect(response).toEqual({ status: 503, body: '' });
  await expect(
    getAuthorizedResponse('http://service.test/data', policy, {
      headers: { 'retry-after': '1' },
    }),
  ).rejects.toThrow('headers');
});

const exchange = async (
  setCookie: string[] | undefined,
  options: Parameters<typeof getAuthorizedResponse>[2],
  statusCode = 200,
) => {
  vi.spyOn(networkPolicy, 'authorizeDestination').mockResolvedValue({
    url: new URL('https://service.test/'),
    address: { address: '10.0.0.4', family: 4 },
  });
  const req = Object.assign(new NodeEvents(), { destroy: vi.fn<() => void>() });
  const res = Object.assign(new NodeEvents(), {
    statusCode,
    headers: { 'set-cookie': setCookie },
    destroy: vi.fn<() => void>(),
  });
  const spy = vi.spyOn(https, 'get').mockImplementation((...args: unknown[]) => {
    queueMicrotask(() => {
      (args[2] as (response: typeof res) => void)(res);
      res.emit('end');
      req.emit('close');
    });
    return req as unknown as ReturnType<typeof https.get>;
  });
  const response = await getAuthorizedResponse(
    'https://service.test/',
    { origins: ['https://service.test'], allowPrivate: true },
    options,
  );
  return { response, sent: spy.mock.calls[0]?.[1] as { headers: Record<string, string> } };
};

it.each([
  [['sid=abc; Path=/; HttpOnly'], { value: 'abc' }],
  [['other=1', 'sid="abc"; Max-Age=60'], { value: 'abc', lifetimeSeconds: 60 }],
  [['sid=abc; max-age=0'], { value: 'abc', lifetimeSeconds: 0 }],
  [['sid=abc', 'sid=def'], undefined],
  [['sid='], undefined],
  [['sid=a b'], undefined],
  [['SID=abc'], undefined],
  [undefined, undefined],
])('returns only the requested, well-formed cookie from %j', async (lines, expected) => {
  const { response } = await exchange(lines, { captureCookie: 'sid' });
  expect(response.cookie).toEqual(expected);
});

it('reads Expires when there is no Max-Age', async () => {
  const expires = new Date(Date.now() + 120_000).toUTCString();
  const { response } = await exchange([`sid=abc; Expires=${expires}`], { captureCookie: 'sid' });
  expect(response.cookie?.lifetimeSeconds).toBeGreaterThan(110);
  expect(response.cookie?.lifetimeSeconds).toBeLessThanOrEqual(120);
});

it('hides cookies that were not asked for or came with a failed status', async () => {
  expect((await exchange(['sid=abc'], {})).response).not.toHaveProperty('cookie');
  vi.restoreAllMocks();
  const failed = await exchange(['sid=abc'], { captureCookie: 'sid' }, 401);
  expect(failed.response).not.toHaveProperty('cookie');
});

it('sends a session cookie, but not a caller-supplied cookie header', async () => {
  const { sent } = await exchange(undefined, { sessionCookie: { name: 'sid', value: 'abc' } });
  expect(sent.headers).toEqual({ cookie: 'sid=abc' });
  await expect(exchange(undefined, { headers: { cookie: 'sid=abc' } })).rejects.toThrow(
    'Invalid integration headers.',
  );
  await expect(
    exchange(undefined, { sessionCookie: { name: 'sid', value: 'a;b' } }),
  ).rejects.toThrow('Invalid integration headers.');
});

it.each([{ sessionCookie: { name: 'sid', value: 'abc' } }, { captureCookie: 'sid' }])(
  'requires HTTPS for %j',
  async (options) => {
    vi.spyOn(networkPolicy, 'authorizeDestination').mockResolvedValue({
      url: new URL('http://service.test/'),
      address: { address: '10.0.0.4', family: 4 },
    });
    await expect(
      getAuthorizedResponse(
        'http://service.test/',
        { origins: ['http://service.test'], allowPrivate: true },
        options,
      ),
    ).rejects.toThrow('Credentials require an HTTPS connection.');
  },
);

const listen = async (server: http.Server) => {
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not start.');
  const origin = `http://127.0.0.1:${address.port}`;
  vi.spyOn(networkPolicy, 'authorizeDestination').mockImplementation(
    async (destination: string) => ({
      url: new URL(destination),
      address: { address: '127.0.0.1', family: 4 as const },
    }),
  );
  return origin;
};

it('rejects a body past the limit instead of a generic connection failure', async () => {
  const server = http.createServer((_request, response) => {
    response.end(`{"pad":"${'x'.repeat(300)}"}`);
  });
  const origin = await listen(server);
  try {
    await expect(
      getAuthorizedResponse(
        `${origin}/data`,
        { origins: [origin], allowPrivate: true },
        {
          maxBodyBytes: 100,
        },
      ),
    ).rejects.toThrow('Response exceeded limit.');
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => {
      server.close(() => {
        resolve();
      });
    });
  }
});

it('reports a response that never finishes as a timeout', async () => {
  const server = http.createServer(() => undefined);
  const origin = await listen(server);
  try {
    await expect(
      getAuthorizedResponse(
        `${origin}/data`,
        { origins: [origin], allowPrivate: true },
        {
          timeoutMs: 30,
        },
      ),
    ).rejects.toThrow('Timeout exceeded.');
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => {
      server.close(() => {
        resolve();
      });
    });
  }
});
