import { useState } from 'react';
import { ResponsiveDialog } from '@/components/responsive-dialog';
import { t } from '@/i18n';
import type { Profile } from './account-model';
import { OidcPanel } from './oidc/index';
import { PasskeysForm } from './passkeys/index';
import { PasswordForm } from './password-form';
import { ProfileForm } from './profile-form';
import { TwoFactorForm } from './two-factor/index';
import type { useOidcAccount } from './use-oidc';

export type AccountPanel = 'profile' | 'password' | 'twoFactor' | 'passkeys' | 'oidc';

/** The dialogs the account page opens: one panel at a time. */
export function AccountDialogs({
  profile,
  panel,
  direct,
  oidc,
  onClose,
  onCloseAutoFocus,
  onProfileChange,
  onSessionsChanged,
  onPasskeyCount,
}: {
  profile: Profile;
  panel: AccountPanel | null;
  /** The button that opened the panel already said what to do, so the panel skips its prompt. */
  direct: boolean;
  oidc: ReturnType<typeof useOidcAccount>;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
  onProfileChange: (profile: Profile) => void;
  onSessionsChanged: () => void;
  onPasskeyCount: (count: number) => void;
}) {
  const [locked, setLocked] = useState(false);
  const close = onClose;
  const sessionsChanged = onSessionsChanged;
  return (
    <>
      <ResponsiveDialog
        open={panel === 'profile'}
        onOpenChange={(shown) => !shown && close()}
        onCloseAutoFocus={onCloseAutoFocus}
        title={t('account.profile')}
      >
        <ProfileForm embedded profile={profile} onChange={onProfileChange} onDone={close} />
      </ResponsiveDialog>
      <ResponsiveDialog
        open={panel === 'password'}
        onOpenChange={(shown) => !shown && close()}
        onCloseAutoFocus={onCloseAutoFocus}
        title={t('account.password')}
      >
        <PasswordForm
          embedded
          onChanged={() => {
            sessionsChanged();
            close();
          }}
        />
      </ResponsiveDialog>
      <ResponsiveDialog
        open={panel === 'twoFactor'}
        onOpenChange={(shown) => !shown && close()}
        onCloseAutoFocus={onCloseAutoFocus}
        title={t('account.twoFactor')}
        locked={locked}
      >
        <TwoFactorForm
          embedded
          startEnabling={direct}
          enabled={profile.twoFactorEnabled}
          onLockedChange={setLocked}
          onChanged={(twoFactorEnabled) => {
            onProfileChange({ ...profile, twoFactorEnabled });
            sessionsChanged();
          }}
        />
      </ResponsiveDialog>
      <ResponsiveDialog
        open={panel === 'passkeys'}
        onOpenChange={(shown) => !shown && close()}
        onCloseAutoFocus={onCloseAutoFocus}
        title={t('account.passkeys')}
      >
        <PasskeysForm
          embedded
          startAdding={direct}
          twoFactorEnabled={profile.twoFactorEnabled}
          onChanged={sessionsChanged}
          onCountChange={onPasskeyCount}
        />
      </ResponsiveDialog>
      {oidc.account && (
        <ResponsiveDialog
          open={panel === 'oidc'}
          onOpenChange={(shown) => !shown && close()}
          onCloseAutoFocus={onCloseAutoFocus}
          title={t('account.oidc')}
          size="form"
        >
          <OidcPanel oidc={oidc} onChanged={sessionsChanged} />
        </ResponsiveDialog>
      )}
    </>
  );
}
