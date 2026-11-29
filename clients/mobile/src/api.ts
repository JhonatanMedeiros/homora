import { parseDeviceStatus, type DeviceStatus } from './status.ts';

export const STATUS_PATH = '/api/device/status';
const TIMEOUT_MS = 10_000;
/** The computer that runs the Android emulator, and the device itself. */
const LOOPBACK = new Set(['localhost', '127.0.0.1', '10.0.2.2']);

export type Connection = { url: string; token: string };

export type FetchFailure = 'unauthorized' | 'unreachable' | 'invalid-answer' | 'rate-limited';

export type FetchResult = { ok: true; status: DeviceStatus } | { ok: false; failure: FetchFailure };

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

export const isTokenShaped = (token: string) => /^hmd_[A-Za-z0-9_-]{20,}$/.test(token);

export async function fetchStatus(
  connection: Connection,
  request: typeof fetch = fetch,
): Promise<FetchResult> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const response = await request(`${connection.url}${STATUS_PATH}`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${connection.token}` },
      signal: abort.signal,
    });
    if (response.status === 401) return { ok: false, failure: 'unauthorized' };
    if (response.status === 429) return { ok: false, failure: 'rate-limited' };
    if (!response.ok) return { ok: false, failure: 'unreachable' };
    const status = parseDeviceStatus(await response.json().catch(() => null));
    return status ? { ok: true, status } : { ok: false, failure: 'invalid-answer' };
  } catch {
    return { ok: false, failure: 'unreachable' };
  } finally {
    clearTimeout(timer);
  }
}
