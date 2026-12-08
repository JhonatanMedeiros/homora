import { useEffect, useRef, useState } from 'react';
import { t } from '@/i18n';
import type { Protection } from './account-overview';
import type { Profile } from './account-model';
import type { AccountPanel } from './account-dialogs';
import { failed, passkeyAvailability, usePasskeyOrigins, usePasskeys } from './use-passkeys';

/** What protects the account today, for the summary next to the identity card. */
export function useAccountProtections(
  profile: Profile | null,
  open: (panel: AccountPanel, skipPrompt?: boolean) => void,
) {
  const [passkeyCount, setPasskeyCount] = useState<number | null>(null);
  const passkeys = usePasskeys();
  const origins = usePasskeyOrigins();
  const listPasskeys = useRef(passkeys.list);
  useEffect(() => {
    listPasskeys.current = passkeys.list;
  });

  useEffect(() => {
    let active = true;
    void listPasskeys.current().then((result) => {
      if (active && !failed(result)) setPasskeyCount(result.length);
      return null;
    });
    return () => {
      active = false;
    };
  }, []);

  // Passkeys only count as a protection where this browser and address can use them.
  const passkeyUsable =
    (passkeyCount ?? 0) > 0 ||
    (origins !== undefined && passkeyAvailability(origins) === 'available');
  const canAddPasskey = origins !== undefined && passkeyAvailability(origins) === 'available';
  const protections: Protection[] = profile
    ? [
        {
          id: 'password',
          label: t('account.passwordSet'),
          active: true,
          status: t('account.statusActive'),
        },
        {
          id: 'twoFactor',
          label: t('account.twoFactor'),
          active: profile.twoFactorEnabled,
          status: t(profile.twoFactorEnabled ? 'account.statusActive' : 'account.statusOff'),
          action: { label: t('account.twoFactorEnable'), onClick: () => open('twoFactor', true) },
        },
        ...(passkeyUsable
          ? [
              {
                id: 'passkeys' as const,
                label: t('account.passkeys'),
                active: (passkeyCount ?? 0) > 0,
                status:
                  (passkeyCount ?? 0) > 0
                    ? t('account.passkeysCount', { count: passkeyCount ?? 0 })
                    : t('account.passkeysNone'),
                action: {
                  label: t('account.passkeyAdd'),
                  onClick: () => open('passkeys', canAddPasskey),
                },
              },
            ]
          : []),
      ]
    : [];
  return { protections, setPasskeyCount };
}
