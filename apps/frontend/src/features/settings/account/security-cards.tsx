import { KeyRound, Lock, LogIn, Smartphone } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { SecurityCard } from './account-overview';
import type { Profile } from './account-model';
import type { AccountPanel } from './account-dialogs';
import type { useOidcAccount } from './use-oidc';

/** One card per way of protecting the account, each opening its panel. */
export function SecurityCards({
  profile,
  oidc,
  open,
}: {
  profile: Profile;
  oidc: ReturnType<typeof useOidcAccount>;
  open: (panel: AccountPanel, skipPrompt?: boolean) => void;
}) {
  return (
    <div className="grid gap-3 md:grid-cols-3 md:gap-4">
      <SecurityCard
        icon={<Lock />}
        title={t('account.password')}
        description={t('account.passwordCardHint')}
        action={
          <Button type="button" variant="outline" onClick={() => open('password')}>
            {t('account.changePassword')}
          </Button>
        }
      />
      <SecurityCard
        icon={<Smartphone />}
        title={t('account.twoFactor')}
        description={t('account.twoFactorDescription')}
        action={
          <Button
            type="button"
            variant={profile.twoFactorEnabled ? 'outline' : 'default'}
            onClick={() => open('twoFactor', !profile.twoFactorEnabled)}
          >
            {t(profile.twoFactorEnabled ? 'account.manage' : 'account.twoFactorEnable')}
          </Button>
        }
      />
      <SecurityCard
        icon={<KeyRound />}
        title={t('account.passkeys')}
        description={t('account.passkeysDescription')}
        action={
          <Button type="button" variant="outline" onClick={() => open('passkeys')}>
            {t('account.manage')}
          </Button>
        }
      />
      {oidc.account && (
        <SecurityCard
          icon={<LogIn />}
          title={oidc.account.name ?? t('account.oidc')}
          description={t('account.oidcDescription')}
          action={
            <Button type="button" variant="outline" onClick={() => open('oidc')}>
              {t(
                oidc.account.identity
                  ? 'account.manage'
                  : oidc.account.provider
                    ? 'account.oidcLink'
                    : 'account.oidcConfigure',
              )}
            </Button>
          }
        />
      )}
    </div>
  );
}
