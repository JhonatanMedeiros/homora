import { apiError, t } from '@/i18n';
import { objectOf, type Parse } from '@/lib/response';

type Failure = { error: string };

/** Calls for the two-step verification settings; every one asks for the password again. */
export function useTwoFactor() {
  async function post<T extends object>(
    path: string,
    body: object,
    parse: Parse<T> = objectOf<T>(),
  ): Promise<T | Failure> {
    const response = await fetch(`/api/auth/two-factor/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => null);
    if (!response?.ok)
      return {
        error: apiError(await response?.json().catch(() => null), t('account.twoFactorFailed')),
      };
    try {
      return parse(await response.json().catch(() => ({})));
    } catch {
      return { error: t('account.twoFactorFailed') };
    }
  }

  return {
    /** Starts the setup: the secret URI and recovery codes are shown only now, once. */
    start: (password: string) =>
      post(
        'enable',
        { password },
        objectOf<{ totpURI: string; backupCodes: string[] }>({
          totpURI: 'string',
          backupCodes: 'array',
        }),
      ),
    /** Proves the app works; only then is the second step turned on. */
    confirm: (code: string) => post<object>('verify-totp', { code }),
    disable: (password: string) => post<object>('disable', { password }),
    regenerate: (password: string) =>
      post(
        'generate-backup-codes',
        { password },
        objectOf<{ backupCodes: string[] }>({ backupCodes: 'array' }),
      ),
  };
}

export const failed = (result: object): result is Failure => 'error' in result;
