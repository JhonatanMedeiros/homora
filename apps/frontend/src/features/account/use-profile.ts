import { useCallback } from 'react';
import { account } from '@homora/contracts';
import type { Profile } from './account-model';
import { setApiData, useApiQuery } from '@/lib/server-state';

/** Name and email of the signed-in account, for the user menu and the Account page. */
export function useProfile() {
  const { data, isError } = useApiQuery(account.profile);
  const profile: Profile | null = data
    ? { name: data.name, email: data.email, twoFactorEnabled: data.twoFactorEnabled === true }
    : null;
  const setProfile = useCallback(
    (next: Profile | null) => setApiData(account.profile, undefined, () => next ?? undefined),
    [],
  );
  return { profile, failed: isError, setProfile };
}
