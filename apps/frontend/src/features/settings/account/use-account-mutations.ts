import { account } from '@homora/contracts';
import { t } from '@/i18n';
import type { Profile } from './account-model';
import { api, apiErrorText } from '@/lib/api-client';
import { setApiData } from '@/lib/server-state';

type Saved = { profile?: Profile; error?: string };

/** Keeps every view of the profile (the user menu, the Account page) on the saved value. */
const saved = (profile: Profile): Saved => {
  setApiData(account.profile, undefined, () => profile);
  return { profile };
};

function saveProfile(name: string): Promise<Saved> {
  return api.request(account.setProfile, { body: { name } }).then(saved, (error: unknown) => ({
    error: apiErrorText(error, t('account.profileFailed')),
  }));
}

function changeEmail(email: string, currentPassword: string): Promise<Saved> {
  return api
    .request(account.setEmail, { body: { email, currentPassword } })
    .then(saved, (error: unknown) => ({
      error: apiErrorText(error, t('account.profileFailed')),
    }));
}

function changePassword(input: {
  currentPassword: string;
  newPassword: string;
  revokeOthers: boolean;
}): Promise<string | null> {
  return api.request(account.setPassword, { body: input }).then(
    () => null,
    (error: unknown) => apiErrorText(error, t('account.passwordFailed')),
  );
}

/** Account changes; each answers what the screen shows next. */
export function useAccountMutations() {
  return { saveProfile, changeEmail, changePassword };
}
