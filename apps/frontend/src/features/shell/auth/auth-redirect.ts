import type { AuthStatus } from './use-auth';
import { t } from '@/i18n';
import { type AuthAnswer } from '@/lib/auth-request';

export { clearEntrance } from '../entrance';

/** "Try again in 40 s" for a rate-limited response, or null when the wait is unknown. */
export function throttleMessage(answer: AuthAnswer<unknown>): string | null {
  if (answer.ok || answer.status !== 429 || answer.retryAfter === null) return null;
  const seconds = answer.retryAfter;
  const wait =
    seconds < 60
      ? t('auth.waitSeconds', { seconds })
      : t('auth.waitMinutes', { minutes: Math.ceil(seconds / 60) });
  return t('auth.tooManyAttempts', { wait });
}

/** A sign-in that needs a second step says so; any other success is a session. */
export const needsSecondStep = (answer: unknown) =>
  typeof answer === 'object' &&
  answer !== null &&
  'twoFactorRedirect' in answer &&
  answer.twoFactorRedirect === true;

/** Remembers in this browser that the person signed out, until they sign in again. */
export const SIGNED_OUT_KEY = 'homora.signed-out';

/** When this tab last left for the provider by itself, so that it can never loop. */
export const REDIRECTED_KEY = 'homora.oidc-redirected';

export const REDIRECT_PAUSE_MS = 60_000;

export const PROBE_KEY = 'homora.storage-probe';

export const stored = <T>(read: () => T): T | undefined => {
  try {
    return read();
  } catch {
    // Storage can be blocked; the sign-in page still works.
    return undefined;
  }
};

/**
 * Whether opening Homora should leave for the provider without being asked. Never after signing
 * out, after a return from the provider, with `?local=1`, or twice within a minute.
 */
export function shouldRedirect(status: AuthStatus, returned: boolean) {
  const oidc = status.oidc;
  if (!status.configured || status.authenticated || returned) return false;
  if (!oidc?.enabled || !oidc.autoRedirect) return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get('local') === '1' || params.has('error')) return false;
  return claimRedirect();
}

/**
 * Notes that this tab is leaving by itself, and says whether it may. Both memories must work:
 * without them nothing would stop a loop or remember a sign-out.
 */
export function claimRedirect() {
  const claimed = stored(() => {
    if (localStorage.getItem(SIGNED_OUT_KEY)) return false;
    localStorage.setItem(PROBE_KEY, '1');
    localStorage.removeItem(PROBE_KEY);
    const now = Date.now();
    if (now - Number(sessionStorage.getItem(REDIRECTED_KEY) ?? 0) < REDIRECT_PAUSE_MS) return false;
    sessionStorage.setItem(REDIRECTED_KEY, String(now));
    return sessionStorage.getItem(REDIRECTED_KEY) === String(now);
  });
  return claimed === true;
}
