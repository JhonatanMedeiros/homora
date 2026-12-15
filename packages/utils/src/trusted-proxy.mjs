import { isIP } from 'node:net';

/** Accept only an IP address or CIDR, without arbitrary configuration text. */
export function isValidTrustedProxy(proxy) {
  const [address, prefix, ...extra] = proxy.split('/');
  const family = isIP(address);
  return !(
    !family ||
    extra.length > 0 ||
    (prefix !== undefined && (!/^\d+$/u.test(prefix) || Number(prefix) > (family === 4 ? 32 : 128)))
  );
}
