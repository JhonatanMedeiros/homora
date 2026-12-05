import type { FastifyReply } from 'fastify';

/**
 * Sent on every response. `frame-ancestors` alone restricts no scripts or styles, so custom CSS
 * keeps working; a full Content-Security-Policy is a separate decision. A route that needs a
 * stricter value sets its own header after these.
 */
export const SECURITY_HEADERS = {
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
} as const;

export function setSecurityHeaders(reply: FastifyReply) {
  reply.headers(SECURITY_HEADERS);
}

/**
 * A hijacked reply writes straight to the socket and skips Fastify's headers, so the headers
 * already set on it are copied to the raw response first.
 */
export function copyHeadersToRaw(reply: FastifyReply) {
  for (const [name, value] of Object.entries(reply.getHeaders()))
    if (value !== undefined) reply.raw.setHeader(name, value);
}
