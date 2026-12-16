import { z } from 'zod';
import { apiError, t } from '@/i18n/index';
import { anyAnswer, authRequest } from '@/lib/auth-request';

type Failure = { error: string };

const started = z.looseObject({ totpURI: z.string(), backupCodes: z.array(z.string()) });
const regenerated = z.looseObject({ backupCodes: z.array(z.string()) });

async function post<T>(path: string, body: object, schema: z.ZodType<T>): Promise<T | Failure> {
  const answer = await authRequest(`two-factor/${path}`, schema, body);
  if (answer.ok) return answer.data;
  return { error: apiError(answer.body, t('account.twoFactorFailed')) };
}

/** Calls for the two-step verification settings; every one asks for the password again. */
export function useTwoFactor() {
  return {
    /** Starts the setup: the secret URI and recovery codes are shown only now, once. */
    start: (password: string) => post('enable', { password }, started),
    /** Proves the app works; only then is the second step turned on. */
    confirm: (code: string) => post('verify-totp', { code }, anyAnswer),
    disable: (password: string) => post('disable', { password }, anyAnswer),
    regenerate: (password: string) => post('generate-backup-codes', { password }, regenerated),
  };
}

export const failed = (result: unknown): result is Failure =>
  typeof result === 'object' && result !== null && 'error' in result;
