import { useCallback, useRef, useState } from 'react';
import { PageHeader } from '@/components/page-header';
import { FormError } from '@/components/form-error';
import { IdentityCard } from '@/features/settings/account/index';
import { AccountDialogs, type AccountPanel } from '@/features/settings/account/index';
import { AccountSessions } from '@/features/settings/account/index';
import { SecurityCards } from '@/features/settings/account/index';
import type { Profile } from '@/features/settings/account/index';
import { useAccountProtections } from '@/features/settings/account/index';
import { useOidcAccount } from '@/features/settings/account/index';
import { BrowserPreferences } from '@/features/settings/interface/index';
import { accountPath, accountSections, type AccountSection } from '@/features/settings/sections';
import { UnderlineTabs } from '@/components/underline-tabs';
import { t } from '@/i18n';

export function AccountPage({
  profile,
  failed: loadFailed,
  section,
  onProfileChange,
}: {
  profile: Profile | null;
  failed: boolean;
  /** The open subpage. The index shows the profile and protection. */
  section: AccountSection | null;
  onProfileChange: (profile: Profile) => void;
}) {
  // Changing the password can end other sessions, so the list reloads afterwards.
  const [sessionsVersion, setSessionsVersion] = useState(0);
  const [panel, setPanel] = useState<AccountPanel | null>(null);
  // The button that opened a panel may already say what to do, so the panel skips its own prompt.
  const [direct, setDirect] = useState(false);
  const trigger = useRef<HTMLElement | null>(null);
  const open = (next: AccountPanel, skipPrompt = false) => {
    const focused = document.activeElement;
    trigger.current = focused instanceof HTMLElement ? focused : null;
    setDirect(skipPrompt);
    setPanel(next);
  };
  const oidc = useOidcAccount();
  const { protections, setPasskeyCount } = useAccountProtections(profile, open);
  const close = useCallback(() => setPanel(null), []);
  const restoreFocus = (event: Event) => {
    if (!trigger.current?.isConnected) return;
    event.preventDefault();
    trigger.current.focus();
  };
  const sessionsChanged = useCallback(() => setSessionsVersion((value) => value + 1), []);
  const current = section ?? 'protection';
  const identity = profile ? (
    <IdentityCard profile={profile} onEdit={() => open('profile')} />
  ) : (
    <FormError>{loadFailed ? t('account.loadFailed') : ''}</FormError>
  );

  return (
    <section aria-label={t('account.title')} className="flex min-w-0 max-w-4xl flex-col gap-6">
      <PageHeader title={t('account.title')} description={t('account.description')} />
      <UnderlineTabs
        label={t('account.title')}
        active={current}
        className="[&_a]:px-2 sm:[&_a]:px-3"
        items={accountSections.map(({ id, title }) => ({
          id,
          label: t(title),
          to: id === 'protection' ? accountPath() : accountPath(id),
        }))}
      />
      {current === 'protection' && identity}
      {profile && current === 'protection' && (
        <SecurityCards profile={profile} protections={protections} oidc={oidc} open={open} />
      )}
      {section === 'access' && <AccountSessions refreshKey={sessionsVersion} />}
      {section === 'see' && <BrowserPreferences />}
      {profile && (
        <AccountDialogs
          profile={profile}
          panel={panel}
          direct={direct}
          oidc={oidc}
          onClose={close}
          onCloseAutoFocus={restoreFocus}
          onProfileChange={onProfileChange}
          onSessionsChanged={sessionsChanged}
          onPasskeyCount={setPasskeyCount}
        />
      )}
    </section>
  );
}
