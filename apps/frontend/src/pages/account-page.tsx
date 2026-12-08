import { useCallback, useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { FormError } from '@/components/form-error';
import { IdentityCard, ProtectionSummary } from '@/features/settings/account/account-overview';
import { AccountDialogs, type AccountPanel } from '@/features/settings/account/account-dialogs';
import { AccountSessions } from '@/features/settings/account/account-sessions';
import { SecurityCards } from '@/features/settings/account/security-cards';
import type { Profile } from '@/features/settings/account/account-model';
import { useAccountProtections } from '@/features/settings/account/use-account-protections';
import { useOidcAccount } from '@/features/settings/account/use-oidc';
import { t } from '@/i18n';

export function AccountPage({
  profile,
  failed: loadFailed,
  onProfileChange,
}: {
  profile: Profile | null;
  failed: boolean;
  onProfileChange: (profile: Profile) => void;
}) {
  // Changing the password can end other sessions, so the list reloads afterwards.
  const [sessionsVersion, setSessionsVersion] = useState(0);
  const [panel, setPanel] = useState<AccountPanel | null>(null);
  // The button that opened a panel may already say what to do, so the panel skips its own prompt.
  const [direct, setDirect] = useState(false);
  const open = (next: AccountPanel, skipPrompt = false) => {
    setDirect(skipPrompt);
    setPanel(next);
  };
  const oidc = useOidcAccount();
  const { protections, setPasskeyCount } = useAccountProtections(profile, open);
  const close = useCallback(() => setPanel(null), []);
  const sessionsChanged = useCallback(() => setSessionsVersion((value) => value + 1), []);

  return (
    <section aria-label={t('account.title')} className="flex flex-col gap-8">
      <PageHeader title={t('account.title')} description={t('account.description')} />
      {profile ? (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <IdentityCard profile={profile} onEdit={() => open('profile')} />
            <ProtectionSummary items={protections} />
          </div>
          <SecurityCards profile={profile} oidc={oidc} open={open} />
        </>
      ) : (
        <FormError>{loadFailed ? t('account.loadFailed') : ''}</FormError>
      )}
      <AccountSessions refreshKey={sessionsVersion} />
      {profile && (
        <AccountDialogs
          profile={profile}
          panel={panel}
          direct={direct}
          oidc={oidc}
          onClose={close}
          onProfileChange={onProfileChange}
          onSessionsChanged={sessionsChanged}
          onPasskeyCount={setPasskeyCount}
        />
      )}
    </section>
  );
}
