import http from 'node:http';
import https from 'node:https';
import type { LookupFunction } from 'node:net';
import { getCACertificates } from 'node:tls';
import {
  authorizeDestination,
  isPrivateDestination,
  type DestinationPolicy,
} from './network-policy.js';

export type RequestOptions = {
  headers?: Readonly<Record<string, string>>;
  ca?: string;
  /** Trust `ca` alone instead of adding it to the public roots. */
  exclusiveCa?: boolean;
  /** Additional trust only when the authorized, pinned address is private. */
  privateCa?: string;
  /** Disable certificate verification only for explicitly opted-in private monitoring targets. */
  privateInsecureTls?: boolean;
  timeoutMs?: number;
  /** Maximum response size; adapters may lower or raise it up to 2 MB. */
  maxBodyBytes?: number;
  /** Returns 3xx status code instead of failing. Redirect is not followed. */
  reportRedirect?: boolean;
  /** Used for notification delivery and reviewed integration authentication exchanges. */
  jsonBody?: string;
  /** The request body contains credentials and must never travel over HTTP. */
  sensitiveBody?: boolean;
  /** Name of the one cookie to return from a 2xx response; every other cookie stays hidden. */
  captureCookie?: string;
  /** Session credential sent as `Cookie`, kept out of the caller-supplied headers (ADR 0071). */
  sessionCookie?: { name: string; value: string };
};
export type CapturedCookie = {
  value: string;
  /** From `Max-Age`, else `Expires`; zero or negative when already expired. */
  lifetimeSeconds?: number;
};
export type AuthorizedResponse = {
  status: number;
  body: string;
  /** Seconds from a valid `Retry-After` header of a 429 response, clamped to 1..3600. */
  retryAfterSeconds?: number;
  cookie?: CapturedCookie;
};

/** RFC 6265 token and cookie-octet, bounded so `name=value` fits one header. */
const COOKIE_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]{1,64}$/;
const COOKIE_VALUE = /^[\u0021\u0023-\u002B\u002D-\u003A\u003C-\u005B\u005D-\u007E]{1,4000}$/;

export const isCookieName = (name: unknown): name is string =>
  typeof name === 'string' && COOKIE_NAME.test(name);

/** Fails closed: a missing, repeated or malformed cookie yields nothing. */
function readCookie(
  lines: readonly string[] | undefined,
  name: string,
  now = Date.now(),
): CapturedCookie | undefined {
  const found = (lines ?? []).flatMap((line) => {
    const [pair = '', ...attributes] = line.split(';');
    const separator = pair.indexOf('=');
    return separator > 0 && pair.slice(0, separator).trim() === name
      ? [{ raw: pair.slice(separator + 1).trim(), attributes }]
      : [];
  });
  if (found.length !== 1) return undefined;
  const { raw, attributes } = found[0]!;
  const value = raw.length > 1 && raw.startsWith('"') && raw.endsWith('"') ? raw.slice(1, -1) : raw;
  if (!COOKIE_VALUE.test(value)) return undefined;
  const attribute = (wanted: string) =>
    attributes
      .map((part) => part.split('='))
      .find(([key]) => key?.trim().toLowerCase() === wanted)?.[1]
      ?.trim();
  const maxAge = attribute('max-age');
  if (maxAge !== undefined && /^-?\d{1,10}$/.test(maxAge))
    return { value, lifetimeSeconds: Number(maxAge) };
  const expires = Date.parse(attribute('expires') ?? '');
  return Number.isNaN(expires) ? { value } : { value, lifetimeSeconds: (expires - now) / 1000 };
}

/** Integer seconds only; an HTTP date, a fraction or any other text is ignored. */
export function parseRetryAfter(value: string | string[] | undefined): number | undefined {
  if (typeof value !== 'string' || !/^\d{1,9}$/.test(value.trim())) return undefined;
  return Math.min(3600, Math.max(1, Number(value.trim())));
}

/** Authorized request with pinned DNS, bounded responses and no redirects. */
export async function getAuthorizedResponse(
  destination: string,
  policy: DestinationPolicy,
  options: RequestOptions = {},
): Promise<AuthorizedResponse> {
  const timeoutMs = options.timeoutMs ?? 8000;
  if (options.jsonBody !== undefined && Buffer.byteLength(options.jsonBody) > 65536)
    throw new Error('Request exceeded limit.');
  const maxBodyBytes = options.maxBodyBytes ?? 262144;
  if (!Number.isSafeInteger(maxBodyBytes) || maxBodyBytes < 1 || maxBodyBytes > 2_000_000)
    throw new Error('Invalid response limit.');
  const startedAt = Date.now();
  const headers: Record<string, string> = {};
  for (const [key, value] of Object.entries(options.headers ?? {})) {
    const name = key.toLowerCase();
    if (
      !['authorization', 'x-api-key', 'x-ftl-sid', 'accept'].includes(name) ||
      typeof value !== 'string' ||
      value.length > 4096 ||
      /[\r\n]/.test(value) ||
      headers[name] !== undefined
    )
      throw new Error('Invalid integration headers.');
    headers[name] = value;
  }
  const { sessionCookie, captureCookie } = options;
  if (
    (captureCookie !== undefined && !isCookieName(captureCookie)) ||
    (sessionCookie !== undefined &&
      (!isCookieName(sessionCookie.name) || !COOKIE_VALUE.test(sessionCookie.value)))
  )
    throw new Error('Invalid integration headers.');
  if (sessionCookie) headers.cookie = `${sessionCookie.name}=${sessionCookie.value}`;
  const dnsTimer = AbortSignal.timeout(timeoutMs);
  const { url, address } = await Promise.race([
    authorizeDestination(destination, policy),
    new Promise<never>((_, reject) => {
      dnsTimer.addEventListener('abort', () => reject(new Error('DNS resolution timed out.')), {
        once: true,
      });
    }),
  ]);
  const remainingMs = timeoutMs - (Date.now() - startedAt);
  if (remainingMs <= 0) throw new Error('Timeout exceeded.');
  if (
    url.protocol !== 'https:' &&
    (headers.authorization ||
      headers['x-api-key'] ||
      headers['x-ftl-sid'] ||
      headers.cookie ||
      captureCookie !== undefined ||
      options.sensitiveBody)
  )
    throw new Error('Credentials require an HTTPS connection.');
  const pinnedLookup: LookupFunction = (_host, lookupOptions, callback) => {
    if (lookupOptions.all) callback(null, [{ address: address.address, family: address.family }]);
    else callback(null, address.address, address.family);
  };
  const ca =
    options.ca ??
    (policy.allowPrivate && isPrivateDestination(address.address) ? options.privateCa : undefined);
  const roots = options.ca && options.exclusiveCa ? [] : getCACertificates('default');
  const insecureTls =
    options.privateInsecureTls === true &&
    policy.allowPrivate &&
    isPrivateDestination(address.address);
  return new Promise((resolve, reject) => {
    const transport = url.protocol === 'https:' ? https : http;
    const request = options.jsonBody === undefined ? transport.get : transport.request;
    const req = request(
      url,
      {
        method: options.jsonBody === undefined ? 'GET' : 'POST',
        lookup: pinnedLookup,
        agent: false,
        headers:
          options.jsonBody === undefined
            ? headers
            : {
                ...headers,
                'content-type': 'application/json',
                'content-length': Buffer.byteLength(options.jsonBody),
              },
        ...(ca && url.protocol === 'https:' ? { ca: [...roots, ca] } : {}),
        ...(insecureTls && url.protocol === 'https:' ? { rejectUnauthorized: false } : {}),
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400) {
          res.destroy();
          if (options.reportRedirect) {
            resolve({ status, body: '' });
            return;
          }
          reject(new Error(`HTTP ${status} redirect not allowed.`));
          return;
        }
        if (status < 200 || status >= 300) {
          const retryAfterSeconds =
            status === 429 ? parseRetryAfter(res.headers?.['retry-after']) : undefined;
          res.destroy();
          resolve({ status, body: '', ...(retryAfterSeconds ? { retryAfterSeconds } : {}) });
          return;
        }
        const chunks: Buffer[] = [];
        let length = 0;
        res.on('data', (chunk: Buffer) => {
          length += chunk.length;
          if (length > maxBodyBytes) {
            // Reject first. Destroying the socket also emits a generic connection error, and a
            // later rejection cannot replace this one.
            reject(new Error('Response exceeded limit.'));
            req.destroy();
            return;
          }
          chunks.push(chunk);
        });
        res.on('aborted', () => reject(new Error('Incomplete response.')));
        res.on('error', () => reject(new Error('Incomplete response.')));
        res.on('end', () => {
          const cookie = captureCookie
            ? readCookie(res.headers['set-cookie'], captureCookie)
            : undefined;
          resolve({
            status,
            body: Buffer.concat(chunks).toString('utf8'),
            ...(cookie ? { cookie } : {}),
          });
        });
      },
    );
    const timer = setTimeout(() => {
      reject(new Error('Timeout exceeded.'));
      req.destroy();
    }, remainingMs);
    req.on('close', () => clearTimeout(timer));
    // The message stays generic for callers; the system error code (ECONNREFUSED, ENOTFOUND, ...)
    // travels along so the monitor can log why a check failed.
    req.on('error', (error: NodeJS.ErrnoException) =>
      reject(Object.assign(new Error('Connection failed.'), { code: error.code })),
    );
    if (options.jsonBody !== undefined) req.end(options.jsonBody);
  });
}

/** Compatibility with consumers expecting only JSON from HTTP 200 response. */
export async function getAuthorizedJson(
  destination: string,
  policy: DestinationPolicy,
  options?: RequestOptions,
): Promise<unknown> {
  const response = await getAuthorizedResponse(destination, policy, options);
  if (response.status !== 200) throw new Error(`HTTP response ${response.status || 'unknown'}.`);
  try {
    return JSON.parse(response.body) as unknown;
  } catch {
    throw new Error('Invalid JSON response.');
  }
}
