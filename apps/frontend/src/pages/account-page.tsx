import { useCallback, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Link, NavLink } from 'react-router';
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
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n';

export function AccountPage({
  profile,
  failed: loadFailed,
  section,
  onProfileChange,
}: {
  profile: Profile | null;
  failed: boolean;
  /** The open subpage. The index shows who you are and the list. */
  section: AccountSection | null;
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
  const identity = profile ? (
    <IdentityCard profile={profile} onEdit={() => open('profile')} />
  ) : (
    <FormError>{loadFailed ? t('account.loadFailed') : ''}</FormError>
  );

  return (
    <section aria-label={t('account.title')} className="flex flex-col gap-6">
      <div className={cn(section && 'hidden md:block')}>
        <PageHeader title={t('account.title')} description={t('account.description')} />
      </div>
      <div className="flex flex-col gap-6 md:grid md:grid-cols-[15rem_minmax(0,1fr)] md:items-start md:gap-8">
        <div className={cn('order-2 md:order-none md:col-start-1', section && 'hidden md:block')}>
          <AccountNav />
        </div>
        <div className="order-1 flex min-w-0 flex-col gap-6 md:order-none md:col-start-2">
          {section && (
            <Link
              to={accountPath()}
              className="-ml-1 inline-flex min-h-11 w-fit items-center gap-1 text-sm font-medium md:hidden"
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
              {t('account.title')}
            </Link>
          )}
          {section === null && identity}
          {profile && section === 'protection' && (
            <SecurityCards profile={profile} protections={protections} oidc={oidc} open={open} />
          )}
          {section === 'access' && <AccountSessions refreshKey={sessionsVersion} />}
          {section === 'see' && <BrowserPreferences />}
        </div>
      </div>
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

function AccountNav() {
  const groups = [
    { label: 'account.group.account' as const, ids: ['protection', 'access'] as const },
    { label: 'account.group.browser' as const, ids: ['see'] as const },
  ];
  return (
    <nav aria-label={t('account.title')} className="flex flex-col gap-4">
      {groups.map((group) => (
        <div key={group.label} className="flex flex-col gap-1">
          <p className="px-2.5 font-mono text-xs text-muted-foreground">{t(group.label)}</p>
          {group.ids.map((id) => {
            const item = accountSections.find((section) => section.id === id);
            if (!item) return null;
            return (
              <NavLink
                key={item.id}
                to={accountPath(item.id)}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-14 items-center justify-between gap-3 rounded-md px-2.5 py-2 text-sm',
                    isActive ? 'bg-primary/15 text-accent-text' : 'hover:bg-accent',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="min-w-0">
                      <span className="block font-medium">{t(item.title)}</span>
                      <span
                        className={cn(
                          'block text-xs',
                          isActive ? 'text-accent-text/80' : 'text-muted-foreground',
                        )}
                      >
                        {t(item.description)}
                      </span>
                    </span>
                    <ChevronRight
                      aria-hidden="true"
                      className="size-4 shrink-0 text-muted-foreground md:hidden"
                    />
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
