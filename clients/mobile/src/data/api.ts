import {
  DEVICE_HOSTS_PATH,
  DEVICE_INCIDENTS_PATH,
  DEVICE_STATUS_MAX_BYTES,
  DEVICE_STATUS_PATH,
  deviceServicePath,
  parseDeviceHosts,
  parseDeviceIncidents,
  parseDeviceServiceDetail,
  parseDeviceStatus,
  type DeviceRange,
  type DeviceStatus,
} from '@homora/device-contract';

const TIMEOUT_MS = 10_000;
/** Matches the watch cap (1 MB): the server stays below DEVICE_STATUS_MAX_BYTES. */
export const MAX_RESPONSE_BYTES = DEVICE_STATUS_MAX_BYTES + 100_000;
/** The computer that runs the Android emulator, and the device itself. */
const LOOPBACK = new Set(['localhost', '127.0.0.1', '10.0.2.2']);

/** A server as typed or scanned. `name` is what the person calls it; it never travels. */
export type Server = { url: string; token: string; name?: string };

/**
 * A stored server. `id` names the pairing: what the phone keeps about a server is filed under it,
 * never under the address, which another installation may take over.
 */
export type Connection = Server & { id: string };

let userAgent: string | undefined;

/** How the app names itself to the server's logs. Set at start-up: this module has no native parts. */
export function identifyAs(value: string) {
  userAgent = value;
}

export type FetchFailure = 'unauthorized' | 'unreachable' | 'invalid-answer' | 'rate-limited';

/** `revoked`: the server itself said the token is no longer accepted. */
export type FetchResult =
  | { ok: true; status: DeviceStatus }
  | { ok: false; failure: FetchFailure; revoked?: true };

/** The answer of a read besides the status. `not-found`: the server has nothing at that address. */
export type DeviceAnswer<T> =
  | { ok: true; value: T }
  | { ok: false; failure: FetchFailure | 'not-found'; revoked?: true };

/**
 * Turns what a person typed into the server's base address, or null when it cannot be used.
 * The token travels in every request, so plain HTTP is accepted only to this device or the
 * emulator's host, and only in development builds.
 */
export function normalizeServerUrl(input: string, allowLocalHttp: boolean): string | null {
  const text = input.trim();
  if (!text) return null;
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if (url.username || url.password || url.search || url.hash || !url.hostname) return null;
  const secure =
    url.protocol === 'https:' ||
    (allowLocalHttp && url.protocol === 'http:' && LOOPBACK.has(url.hostname));
  if (!secure) return null;
  return `${url.protocol}//${url.host}${url.pathname.replace(/\/+$/, '')}`;
}

async function readStreamCapped(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  chunks: Uint8Array[] = [],
  total = 0,
): Promise<Uint8Array | null> {
  const { done, value } = await reader.read();
  if (done) {
    const combined = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      combined.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return combined;
  }
  const nextTotal = total + value.byteLength;
  if (nextTotal > MAX_RESPONSE_BYTES) {
    await reader.cancel().catch(() => {});
    return null;
  }
  chunks.push(value);
  return readStreamCapped(reader, chunks, nextTotal);
}

export async function readJsonCapped(response: Response): Promise<unknown> {
  const lengthHeader = response.headers.get('content-length');
  if (lengthHeader !== null) {
    const declared = Number(lengthHeader);
    if (Number.isFinite(declared) && declared > MAX_RESPONSE_BYTES) {
      await response.body?.cancel?.().catch(() => {});
      return null;
    }
  }
  const reader = response.body?.getReader?.();
  let text: string;
  if (reader) {
    let combined: Uint8Array | null;
    try {
      combined = await readStreamCapped(reader);
    } finally {
      reader.releaseLock();
    }
    if (!combined) return null;
    text = new TextDecoder().decode(combined);
  } else {
    text = await response.text();
    if (new TextEncoder().encode(text).byteLength > MAX_RESPONSE_BYTES) return null;
  }
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/**
 * A 401 alone may come from something in front of Homora, such as a proxy asking for a password.
 * Only the answer of the server itself confirms that the token was revoked.
 */
async function refusal(response: Response): Promise<DeviceAnswer<never>> {
  const body = (await readJsonCapped(response).catch(() => null)) as { code?: unknown } | null;
  return body?.code === 'auth-required'
    ? { ok: false, failure: 'unauthorized', revoked: true }
    : { ok: false, failure: 'unauthorized' };
}

async function ask<T>(
  connection: Server,
  path: string,
  parse: (body: unknown) => T | null,
  request: typeof fetch,
): Promise<DeviceAnswer<T>> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const response = await request(`${connection.url}${path}`, {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${connection.token}`,
        ...(userAgent && { 'User-Agent': userAgent }),
      },
      // A redirect could carry the Bearer token to another origin.
      redirect: 'error',
      signal: abort.signal,
    });
    if (response.redirected || response.type === 'opaqueredirect') {
      return { ok: false, failure: 'unreachable' };
    }
    if (response.status === 401) return await refusal(response);
    if (response.status === 404) return { ok: false, failure: 'not-found' };
    if (response.status === 429) return { ok: false, failure: 'rate-limited' };
    if (!response.ok) return { ok: false, failure: 'unreachable' };
    const value = parse(await readJsonCapped(response).catch(() => null));
    return value ? { ok: true, value } : { ok: false, failure: 'invalid-answer' };
  } catch {
    return { ok: false, failure: 'unreachable' };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchStatus(
  connection: Server,
  request: typeof fetch = fetch,
): Promise<FetchResult> {
  const answer = await ask(connection, DEVICE_STATUS_PATH, parseDeviceStatus, request);
  if (answer.ok) return { ok: true, status: answer.value };
  // Without the status route there is no Homora behind the address.
  const failure = answer.failure === 'not-found' ? 'unreachable' : answer.failure;
  return answer.revoked ? { ok: false, failure, revoked: true } : { ok: false, failure };
}

export const fetchServiceDetail = (
  connection: Server,
  id: number,
  range: DeviceRange,
  request: typeof fetch = fetch,
) => ask(connection, deviceServicePath(id, range), parseDeviceServiceDetail, request);

export const fetchIncidents = (connection: Server, request: typeof fetch = fetch) =>
  ask(connection, DEVICE_INCIDENTS_PATH, parseDeviceIncidents, request);

export const fetchHosts = (connection: Server, request: typeof fetch = fetch) =>
  ask(connection, DEVICE_HOSTS_PATH, parseDeviceHosts, request);
