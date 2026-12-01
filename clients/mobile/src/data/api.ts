import {
  DEVICE_HOSTS_PATH,
  DEVICE_INCIDENTS_PATH,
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
/** The computer that runs the Android emulator, and the device itself. */
const LOOPBACK = new Set(['localhost', '127.0.0.1', '10.0.2.2']);

/** `name` is what the person calls the server; it never travels. */
export type Connection = { url: string; token: string; name?: string };

export type FetchFailure = 'unauthorized' | 'unreachable' | 'invalid-answer' | 'rate-limited';

export type FetchResult = { ok: true; status: DeviceStatus } | { ok: false; failure: FetchFailure };

/** The answer of a read besides the status. `not-found`: the server has nothing at that address. */
export type DeviceAnswer<T> =
  | { ok: true; value: T }
  | { ok: false; failure: FetchFailure | 'not-found' };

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

async function ask<T>(
  connection: Connection,
  path: string,
  parse: (body: unknown) => T | null,
  request: typeof fetch,
): Promise<DeviceAnswer<T>> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const response = await request(`${connection.url}${path}`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${connection.token}` },
      signal: abort.signal,
    });
    if (response.status === 401) return { ok: false, failure: 'unauthorized' };
    if (response.status === 404) return { ok: false, failure: 'not-found' };
    if (response.status === 429) return { ok: false, failure: 'rate-limited' };
    if (!response.ok) return { ok: false, failure: 'unreachable' };
    const value = parse(await response.json().catch(() => null));
    return value ? { ok: true, value } : { ok: false, failure: 'invalid-answer' };
  } catch {
    return { ok: false, failure: 'unreachable' };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchStatus(
  connection: Connection,
  request: typeof fetch = fetch,
): Promise<FetchResult> {
  const answer = await ask(connection, DEVICE_STATUS_PATH, parseDeviceStatus, request);
  if (answer.ok) return { ok: true, status: answer.value };
  // Without the status route there is no Homora behind the address.
  return {
    ok: false,
    failure: answer.failure === 'not-found' ? 'unreachable' : answer.failure,
  };
}

export const fetchServiceDetail = (
  connection: Connection,
  id: number,
  range: DeviceRange,
  request: typeof fetch = fetch,
) => ask(connection, deviceServicePath(id, range), parseDeviceServiceDetail, request);

export const fetchIncidents = (connection: Connection, request: typeof fetch = fetch) =>
  ask(connection, DEVICE_INCIDENTS_PATH, parseDeviceIncidents, request);

export const fetchHosts = (connection: Connection, request: typeof fetch = fetch) =>
  ask(connection, DEVICE_HOSTS_PATH, parseDeviceHosts, request);
