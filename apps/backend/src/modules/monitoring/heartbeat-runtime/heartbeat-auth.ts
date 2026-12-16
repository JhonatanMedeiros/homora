import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const digest = (value: string) => createHash('sha256').update(value).digest();
const dummy = Buffer.alloc(32);

/** Hash comparison is constant-time and an unknown ID takes the same credential path. */
export function heartbeatTokenMatches(stored: string | undefined, token: string): boolean {
  const valid = stored !== undefined && /^[0-9a-f]{64}$/u.test(stored);
  const bytes = valid ? Buffer.from(stored, 'hex') : dummy;
  const equal = timingSafeEqual(bytes, digest(token));
  return valid && equal;
}
export const heartbeatTokenHash = (token: string) => digest(token).toString('hex');

export const makeHeartbeatToken = () => randomBytes(32).toString('base64url');
