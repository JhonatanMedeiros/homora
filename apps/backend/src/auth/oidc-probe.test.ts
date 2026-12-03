import https from 'node:https';
import { afterEach, expect, it, vi } from 'vitest';
import * as networkPolicy from '../network/network-policy.js';
import * as networkRequest from '../network/network-request.js';
import { oidcDiscoveryUrl, probeOidcProvider } from './oidc-probe.js';

afterEach(() => vi.restoreAllMocks());

const validDiscovery = (issuer: string, overrides: Record<string, unknown> = {}) => ({
  issuer,
  authorization_endpoint: `${issuer}authorize`,
  token_endpoint: `${issuer}token`,
  jwks_uri: `${issuer}jwks`,
  id_token_signing_alg_values_supported: ['RS256'],
  ...overrides,
});

const validJwks = { keys: [{ kty: 'RSA', kid: 'k1', n: 'abc', e: 'AQAB' }] };

function makeStream() {
  const listeners = new Map<string, ((...args: unknown[]) => void)[]>();
  return {
    on(event: string, fn: (...args: unknown[]) => void) {
      const list = listeners.get(event) ?? [];
      list.push(fn);
      listeners.set(event, list);
      return this;
    },
    once(event: string, fn: (...args: unknown[]) => void) {
      const wrapped = (...args: unknown[]) => {
        listeners.set(
          event,
          (listeners.get(event) ?? []).filter((entry) => entry !== wrapped),
        );
        fn(...args);
      };
      return this.on(event, wrapped);
    },
    emit(event: string, ...args: unknown[]) {
      for (const fn of (listeners.get(event) ?? []).slice()) fn(...args);
      return true;
    },
  };
}

function allowOnlyDiscovery(issuer: string) {
  const realAuthorize = networkPolicy.authorizeDestination;
  const discoveryUrl = oidcDiscoveryUrl(issuer);
  vi.spyOn(networkPolicy, 'authorizeDestination').mockImplementation((dest, policy) => {
    if (dest === discoveryUrl) {
      return Promise.resolve({
        url: new URL(dest),
        address: { address: '192.168.1.50', family: 4 },
      });
    }
    return realAuthorize(dest, policy);
  });
}

function makeDestroyWithError(req: ReturnType<typeof makeStream>) {
  return vi.fn<(error?: Error) => void>((error) => {
    if (error) req.emit('error', error);
  });
}

it.each([
  'https://127.0.0.1/oidc/',
  'https://169.254.169.254/latest/meta-data/',
  'https://0.0.0.0/oidc/',
  'https://[::1]/oidc/',
  'https://[fe80::1]/oidc/',
  'https://[::ffff:169.254.169.254]/oidc/',
  'https://[::ffff:127.0.0.1]/oidc/',
])('blocks forbidden SSRF destination %s without opening a socket', async (issuer) => {
  const httpsSpy = vi.spyOn(https, 'get');
  await expect(probeOidcProvider(issuer)).resolves.toBe('unreachable');
  expect(httpsSpy).not.toHaveBeenCalled();
});

it('blocks a discovery document whose jwks_uri points to a forbidden address', async () => {
  const issuer = 'https://idp.homelab.test/';
  allowOnlyDiscovery(issuer);
  const req = Object.assign(makeStream(), { destroy: vi.fn<() => void>() });
  const res = Object.assign(makeStream(), { statusCode: 200, destroy: vi.fn<() => void>() });
  const httpsSpy = vi.spyOn(https, 'get').mockImplementation((...args: unknown[]) => {
    queueMicrotask(() => {
      (args[2] as (response: typeof res) => void)(res);
      res.emit(
        'data',
        Buffer.from(
          JSON.stringify(
            validDiscovery(issuer, { jwks_uri: 'https://169.254.169.254/latest/meta-data/' }),
          ),
        ),
      );
      res.emit('end');
      req.emit('close');
    });
    return req as unknown as ReturnType<typeof https.get>;
  });

  await expect(probeOidcProvider(issuer)).resolves.toBe('unreachable');
  // Only the discovery document was fetched; the forbidden jwks_uri never opened a socket.
  expect(httpsSpy).toHaveBeenCalledTimes(1);
});

it('rejects 3xx redirects during discovery and jwks fetches', async () => {
  const issuer = 'https://idp.homelab.test/';
  vi.spyOn(networkPolicy, 'authorizeDestination').mockResolvedValue({
    url: new URL(oidcDiscoveryUrl(issuer)),
    address: { address: '10.0.0.20', family: 4 },
  });
  const req = Object.assign(makeStream(), { destroy: vi.fn<() => void>() });
  const res = Object.assign(makeStream(), {
    statusCode: 302,
    headers: { location: 'https://169.254.169.254/latest/meta-data/' },
    destroy: vi.fn<() => void>(),
  });
  const httpsSpy = vi.spyOn(https, 'get').mockImplementation((...args: unknown[]) => {
    queueMicrotask(() => {
      (args[2] as (response: typeof res) => void)(res);
      req.emit('close');
    });
    return req as unknown as ReturnType<typeof https.get>;
  });

  await expect(probeOidcProvider(issuer)).resolves.toBe('unreachable');
  expect(httpsSpy).toHaveBeenCalledTimes(1);
  expect(res.destroy).toHaveBeenCalled();
});

it('allows private-network homelab issuers via the authorized transport with bounded size', async () => {
  const issuer = 'https://192.168.1.50/oidc/';
  const spy = vi
    .spyOn(networkRequest, 'getAuthorizedResponse')
    .mockResolvedValueOnce({ status: 200, body: JSON.stringify(validDiscovery(issuer)) })
    .mockResolvedValueOnce({ status: 200, body: JSON.stringify(validJwks) });

  await expect(probeOidcProvider(issuer)).resolves.toBeNull();
  expect(spy).toHaveBeenCalledTimes(2);
  expect(spy).toHaveBeenNthCalledWith(
    1,
    oidcDiscoveryUrl(issuer),
    { origins: ['https://192.168.1.50'], allowPrivate: true },
    { timeoutMs: 5_000, maxBodyBytes: 256 * 1024 },
  );
  expect(spy).toHaveBeenNthCalledWith(
    2,
    'https://192.168.1.50/oidc/jwks',
    { origins: ['https://192.168.1.50'], allowPrivate: true },
    { timeoutMs: 5_000, maxBodyBytes: 256 * 1024 },
  );
});

it('treats oversized responses as unreachable', async () => {
  const issuer = 'https://idp.homelab.test/';
  vi.spyOn(networkPolicy, 'authorizeDestination').mockResolvedValue({
    url: new URL(oidcDiscoveryUrl(issuer)),
    address: { address: '192.168.1.50', family: 4 },
  });
  const req = makeStream();
  const mockReq = Object.assign(req, { destroy: makeDestroyWithError(req) });
  const res = Object.assign(makeStream(), { statusCode: 200, destroy: vi.fn<() => void>() });
  vi.spyOn(https, 'get').mockImplementation((...args: unknown[]) => {
    queueMicrotask(() => {
      (args[2] as (response: typeof res) => void)(res);
      res.emit('data', Buffer.alloc(256 * 1024 + 1, 'a'));
      mockReq.emit('close');
    });
    return mockReq as unknown as ReturnType<typeof https.get>;
  });

  await expect(probeOidcProvider(issuer)).resolves.toBe('unreachable');
});
