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
};
export type AuthorizedResponse = {
  status: number;
  body: string;
  /** Seconds from a valid `Retry-After` header of a 429 response, clamped to 1..3600. */
  retryAfterSeconds?: number;
};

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
    (headers.authorization || headers['x-api-key'] || headers['x-ftl-sid'] || options.sensitiveBody)
  )
    throw new Error('Credentials require an HTTPS connection.');
  const pinnedLookup: LookupFunction = (_host, lookupOptions, callback) => {
    if (lookupOptions.all) callback(null, [{ address: address.address, family: address.family }]);
    else callback(null, address.address, address.family);
  };
  const ca =
    options.ca ??
    (policy.allowPrivate && isPrivateDestination(address.address) ? options.privateCa : undefined);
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
        ...(ca && url.protocol === 'https:' ? { ca: [...getCACertificates('default'), ca] } : {}),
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
            req.destroy(new Error('Response exceeded limit.'));
            return;
          }
          chunks.push(chunk);
        });
        res.on('aborted', () => reject(new Error('Incomplete response.')));
        res.on('error', () => reject(new Error('Incomplete response.')));
        res.on('end', () => resolve({ status, body: Buffer.concat(chunks).toString('utf8') }));
      },
    );
    const timer = setTimeout(() => req.destroy(new Error('Timeout exceeded.')), remainingMs);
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
