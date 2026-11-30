import { isTokenShaped, normalizeServerUrl, type Connection } from './api.ts';

/**
 * Reads the QR code of Settings › Devices (`devicePairing` in the shared package). Anything else,
 * including a code of a later version, gives null.
 */
export function parsePairing(text: string, allowLocalHttp: boolean): Connection | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null) return null;
  const { homora, url, token } = value as Record<string, unknown>;
  if (homora !== 1 || typeof url !== 'string' || typeof token !== 'string') return null;
  const server = normalizeServerUrl(url, allowLocalHttp);
  return server && isTokenShaped(token) ? { url: server, token } : null;
}
