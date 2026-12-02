import { parseHttpUrl } from '@homora/utils';
import type { CheckType } from './services.js';

/**
 * Checks that speak a database protocol without logging in. Their address uses the protocol's own
 * scheme (`postgres://host[:port]`) instead of `http(s)://`.
 */
export const DATABASE_CHECK_TYPES = ['postgres', 'mysql', 'redis'] as const;
export type DatabaseCheckType = (typeof DATABASE_CHECK_TYPES)[number];
export const DATABASE_DEFAULT_PORTS: Record<DatabaseCheckType, number> = {
  postgres: 5432,
  mysql: 3306,
  redis: 6379,
};
export const isDatabaseCheck = (value: unknown): value is DatabaseCheckType =>
  typeof value === 'string' && (DATABASE_CHECK_TYPES as readonly string[]).includes(value);

export type DatabaseAddress = { hostname: string; port: number; href: string };

/**
 * Parses `postgres://host[:port]` (or `mysql://`, `redis://`) for the given type. A user, password,
 * path, query or fragment makes it invalid: the check never logs in. Host rules are the same as
 * for an HTTP address, and the port falls back to the protocol's default.
 */
export function parseDatabaseAddress(
  value: unknown,
  type: DatabaseCheckType,
): DatabaseAddress | null {
  if (typeof value !== 'string' || value.length > 2048 || /[\s\\?#@]/u.test(value)) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== `${type}:` || url.username || url.password || !url.host) return null;
  if (url.search || url.hash || (url.pathname !== '' && url.pathname !== '/')) return null;
  // Host rules (IDNA, IPv4 and IPv6 forms) come from the HTTP parser; the port is read from the
  // original URL because `http:` would drop a port of 80.
  const host = parseHttpUrl(`http://${url.hostname}`, { allowPath: false });
  if (!host || !host.hostname) return null;
  const port = url.port ? Number(url.port) : DATABASE_DEFAULT_PORTS[type];
  if (!Number.isInteger(port) || port < 1 || port > 65_535) return null;
  return {
    hostname: host.hostname,
    port,
    href: `${type}://${host.hostname}${url.port ? `:${port}` : ''}`,
  };
}

const isHttpCheckUrl = (value: unknown): value is string =>
  typeof value === 'string' &&
  !/[\s\\]/u.test(value) &&
  !value.includes('?') &&
  !value.includes('#') &&
  parseHttpUrl(value, { allowQuery: false, allowHash: false, maxLength: 2048 }) !== null;

/**
 * A complete monitoring target, without credentials, query, or fragment. With a type, the address
 * must fit it: the database scheme for a database check, `http(s)` for every other check. Without
 * one it accepts any of them, for fields validated before the type is known.
 */
export function isCheckUrl(value: unknown, type?: CheckType): value is string {
  if (type === undefined)
    return (
      isHttpCheckUrl(value) ||
      DATABASE_CHECK_TYPES.some((database) => parseDatabaseAddress(value, database) !== null)
    );
  return isDatabaseCheck(type) ? parseDatabaseAddress(value, type) !== null : isHttpCheckUrl(value);
}

/**
 * Whether a monitor's type and its check address belong together. A database check has no HTTP
 * address to fall back to, so it needs its own; other types may leave it empty.
 */
export const isCheckTarget = (type: CheckType, checkUrl: string | null | undefined) =>
  checkUrl === null || checkUrl === undefined ? !isDatabaseCheck(type) : isCheckUrl(checkUrl, type);

/**
 * A check address as sent, with the type when it is sent too. Leaving either out keeps the stored
 * value, so only a pair sent together is checked here; the stores check the merged pair.
 */
export function isCheckInput(type: CheckType | undefined, checkUrl: string | null | undefined) {
  if (checkUrl === undefined) return true;
  return type === undefined
    ? checkUrl === null || isCheckUrl(checkUrl)
    : isCheckTarget(type, checkUrl);
}

/** Database addresses are stored in one spelling; HTTP addresses are kept as written. */
export function normalizeCheckUrl(value: string | null): string | null {
  if (value === null) return null;
  for (const type of DATABASE_CHECK_TYPES) {
    const address = parseDatabaseAddress(value, type);
    if (address) return address.href;
  }
  return value;
}
