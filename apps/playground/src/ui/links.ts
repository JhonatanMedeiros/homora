import type { Locale } from '@/i18n';

const DOCS_ORIGIN = 'https://homora-dash.vercel.app';

/** Localized installation guide link — the primary intended outbound navigation from Playground. */
export function installGuideUrl(locale: Locale): string {
  return locale === 'pt-BR'
    ? `${DOCS_ORIGIN}/pt-BR/user-guide/getting-started`
    : `${DOCS_ORIGIN}/user-guide/getting-started`;
}

/**
 * Canonical Playground homepage URL with zero query parameters, fragments, scenario identifiers,
 * serialized state or tokens. Opening it in a fresh browser always starts Home Starter.
 */
export function canonicalPlaygroundUrl(
  locationLike?: Pick<Location, 'origin' | 'pathname'>,
): string {
  const loc = locationLike ?? (typeof window === 'undefined' ? null : window.location);
  if (!loc) return '/';
  return `${loc.origin}${loc.pathname}`;
}
