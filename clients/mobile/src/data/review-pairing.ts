import { normalizeServerUrl } from './api';

export function parseReviewPairing(text: string, activeUrl: string): string | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null || !('homoraReview' in data) || !('url' in data) || !('token' in data)) return null;
  if (data.homoraReview !== 1 || typeof data.url !== 'string' || typeof data.token !== 'string') return null;
  if (normalizeServerUrl(data.url, false) !== activeUrl || !/^hmr_[A-Za-z0-9_-]{20,100}$/.test(data.token)) return null;
  return data.token;
}
