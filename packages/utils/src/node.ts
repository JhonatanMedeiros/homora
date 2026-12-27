import { X509Certificate } from 'node:crypto';
export { isValidTrustedProxy } from '../src/trusted-proxy.mjs';

const PEM_CERTIFICATE =
  /^\s*-----BEGIN CERTIFICATE-----[\r\n]+[A-Za-z0-9+/=\r\n]+-----END CERTIFICATE-----\s*$/;

/**
 * True when `ca` is one PEM certificate within 64 KiB that can be a trust anchor.
 * A CA constraint is enough. A self-signed server certificate is too: UniFi OS signs its own
 * certificate without `CA:TRUE`, and Node trusts that certificate when it is the anchor.
 */
export function isValidCaPem(ca: string): boolean {
  if (Buffer.byteLength(ca) > 65536 || !PEM_CERTIFICATE.test(ca)) return false;
  try {
    const certificate = new X509Certificate(ca);
    return certificate.ca || certificate.verify(certificate.publicKey);
  } catch {
    return false;
  }
}
