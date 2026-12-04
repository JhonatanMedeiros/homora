import { useCallback, useEffect } from 'react';
import { account } from '@homora/contracts';
import { t } from '@/i18n';
import type { AccountSession } from './account-model';
import { api, apiErrorText } from '@/lib/api-client';
import { invalidate, useApiQuery } from '@/lib/server-state';

const load = () => invalidate(account.sessions);

/** The sessions of the signed-in account; `revoke` ends one, or every other one with `'others'`. */
export function useAccountSessions(refreshKey: number) {
  const { data, isError } = useApiQuery(account.sessions);
  const sessions: AccountSession[] | null = data ?? null;

  useEffect(() => {
    if (refreshKey > 0) void load();
  }, [refreshKey]);

  /** Resolves to the message to show when the session could not be ended. */
  const revoke = useCallback(async (target: string): Promise<string | null> => {
    const failure = await (
      target === 'others'
        ? api.request(account.revokeOtherSessions)
        : api.request(account.revokeSession, { params: { id: target } })
    ).then(
      () => null,
      (error: unknown) => apiErrorText(error, t('account.sessionFailed')),
    );
    await load();
    return failure;
  }, []);

  return { sessions, error: isError ? t('account.sessionsFailed') : '', load, revoke };
}
