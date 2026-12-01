import { apiError, t } from '@/i18n';
import type { Profile } from './account-model';
import { objectOf, readJson } from '@/lib/response';

export function useAccountMutations() {
  async function saveProfile(name: string): Promise<{ profile?: Profile; error?: string }> {
    const response = await fetch('/api/account', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    }).catch(() => null);
    if (!response?.ok) {
      return {
        error: apiError(await response?.json().catch(() => null), t('account.profileFailed')),
      };
    }
    return {
      profile: await readJson(response, objectOf<Profile>({ name: 'string', email: 'string' })),
    };
  }

  async function changeEmail(
    email: string,
    currentPassword: string,
  ): Promise<{ profile?: Profile; error?: string }> {
    const response = await fetch('/api/account/email', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, currentPassword }),
    }).catch(() => null);
    if (!response?.ok) {
      return {
        error: apiError(await response?.json().catch(() => null), t('account.profileFailed')),
      };
    }
    return {
      profile: await readJson(response, objectOf<Profile>({ name: 'string', email: 'string' })),
    };
  }

  async function changePassword(input: {
    currentPassword: string;
    newPassword: string;
    revokeOthers: boolean;
  }): Promise<string | null> {
    const response = await fetch('/api/account/password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    }).catch(() => null);
    if (response?.ok) return null;
    return apiError(await response?.json().catch(() => null), t('account.passwordFailed'));
  }

  return { saveProfile, changeEmail, changePassword };
}
