import {
  DATABASE_CHECK_TYPES,
  DATABASE_DEFAULT_PORTS,
  isDatabaseCheck,
  parseDatabaseAddress,
  type CheckType,
} from '@homora/shared';

/** Host and port written in an address of any check scheme, or null when it has none. */
function hostAndPort(address: string | null | undefined) {
  if (!address) return null;
  for (const type of DATABASE_CHECK_TYPES) {
    const database = parseDatabaseAddress(address, type);
    if (database) return { hostname: database.hostname, port: String(database.port) };
  }
  try {
    const url = new URL(address);
    return url.protocol === 'http:' || url.protocol === 'https:'
      ? { hostname: url.hostname, port: url.port }
      : null;
  } catch {
    return null;
  }
}

/**
 * The address to show after picking another check type. A database check needs its own scheme,
 * so it suggests one on the same host with the protocol's default port; leaving a database check
 * turns its address back into `http://host` (keeping the port for TCP). Other addresses stay as
 * typed. `fallback` (the card's own URL) supplies the host when there is no address yet.
 */
export function addressForCheckType(
  next: CheckType,
  address: string | null,
  fallback?: string,
): string | null {
  if (isDatabaseCheck(next)) {
    if (address && parseDatabaseAddress(address, next)) return address;
    const hostname = (hostAndPort(address) ?? hostAndPort(fallback))?.hostname;
    return hostname ? `${next}://${hostname}:${DATABASE_DEFAULT_PORTS[next]}` : `${next}://`;
  }
  if (!address || !DATABASE_CHECK_TYPES.some((type) => parseDatabaseAddress(address, type)))
    return address;
  const target = hostAndPort(address);
  if (!target) return null;
  return next === 'tcp' ? `http://${target.hostname}:${target.port}` : `http://${target.hostname}`;
}

/**
 * Browser pattern for the address field: the scheme of a database check, http(s) otherwise.
 * Browsers compile it with the `v` flag, where a `/` inside a class must be escaped.
 */
export const checkAddressPattern = (type: CheckType) =>
  isDatabaseCheck(type) ? `${type}://[^\\/?#@\\s]+/?` : 'https?://[^\\/?#@\\s]+(/[^?#\\s]*)?';
