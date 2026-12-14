import type { Service } from '@homora/shared';

/** Normalized destination size. QR version 40 at this error correction holds a little more. */
export const QR_MAX_CHARS = 2000;

const SECRET_KEYS = new Set([
  'access_token',
  'api_key',
  'auth',
  'credential',
  'jwt',
  'password',
  'secret',
  'session',
  'sig',
  'signature',
  'token',
]);

export type QrFailure = 'empty' | 'scheme' | 'credentials' | 'secret' | 'length';
export type QrReview = { ok: true; destination: string } | { ok: false; error: QrFailure };
export type QrChoice = { id: string; label: string; destination: string };

function tooLong(value: string): boolean {
  return value.length > QR_MAX_CHARS || new TextEncoder().encode(value).length > QR_MAX_CHARS;
}

function secretKey(key: string): boolean {
  return SECRET_KEYS.has(key.trim().toLowerCase().replaceAll('-', '_'));
}

function hasSecretKey(params: URLSearchParams): boolean {
  for (const key of params.keys()) if (secretKey(key)) return true;
  return false;
}

function hashParams(hash: string): URLSearchParams {
  const body = hash.startsWith('#') ? hash.slice(1) : hash;
  const query = body.includes('?') ? body.slice(body.indexOf('?') + 1) : body;
  if (!query.includes('=')) return new URLSearchParams();
  return new URLSearchParams(query);
}

/** The exact address a code would encode. Nothing is opened or stored. */
export function reviewQrDestination(input: string): QrReview {
  const trimmed = input.trim();
  if (!trimmed) return { ok: false, error: 'empty' };
  if (tooLong(trimmed)) return { ok: false, error: 'length' };
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return { ok: false, error: 'scheme' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return { ok: false, error: 'scheme' };
  if (url.username || url.password) return { ok: false, error: 'credentials' };
  if (hasSecretKey(url.searchParams) || hasSecretKey(hashParams(url.hash))) {
    return { ok: false, error: 'secret' };
  }
  if (tooLong(url.href)) return { ok: false, error: 'length' };
  return { ok: true, destination: url.href };
}

function choiceLabel(serviceName: string, extra: string, destination: string): string {
  const name = serviceName.trim();
  const detail = extra.trim();
  if (name && detail) return `${name} · ${detail}`;
  return name || detail || destination;
}

/** Launch addresses already loaded for this account. Invalid ones are left out. */
export function qrChoices(services: readonly Service[]): QrChoice[] {
  const choices: QrChoice[] = [];
  for (const service of services) {
    const primary = reviewQrDestination(service.url);
    if (primary.ok) {
      choices.push({
        id: `service:${service.id}`,
        label: choiceLabel(service.name, '', primary.destination),
        destination: primary.destination,
      });
    }
    for (const link of service.links ?? []) {
      const reviewed = reviewQrDestination(link.url);
      if (!reviewed.ok) continue;
      choices.push({
        id: `link:${link.id}`,
        label: choiceLabel(service.name, link.name, reviewed.destination),
        destination: reviewed.destination,
      });
    }
  }
  return choices;
}
