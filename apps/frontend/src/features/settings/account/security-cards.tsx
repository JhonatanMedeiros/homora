import type { ReactNode } from 'react';
import { KeyRound, Lock, LogIn, Smartphone } from 'lucide-react';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { Card, CardContent, CardHeader } from '@homora/ui/card';
import { cn } from '@homora/ui/lib/utils';
import { StatusLight } from '@/components/status-light';
import { t } from '@/i18n';
import type { Protection } from './account-overview';
import type { Profile } from './account-model';
import type { AccountPanel } from './account-dialogs';
import type { useOidcAccount } from './use-oidc';

function SecurityRow({
  icon,
  title,
  description,
  active,
  status,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  active?: boolean;
  status?: string;
  action: ReactNode;
}) {
  return (
    <li className="flex flex-col gap-3 py-4 first:pt-2 last:pb-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="flex min-w-0 items-start gap-3">
        <span aria-hidden="true" className="mt-0.5 shrink-0 text-muted-foreground [&_svg]:size-4">
          {icon}
        </span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h3 className="text-sm font-semibold">{title}</h3>
            {status && (
              <StatusLight
                state={active ? 'available' : 'unknown'}
                label={status}
                className="text-xs"
              />
            )}
          </div>
          <p className="mt-0.5 max-w-[60ch] text-sm text-muted-foreground">{description}</p>
        </div>
      </div>
      <div className="shrink-0 pl-7 sm:pl-0">{action}</div>
    </li>
  );
}

/**
 * Unified account protection summary and security controls in one structured list, avoiding
 * duplicate buttons and repetitive card grids.
 */
export function SecurityCards({
  profile,
  protections,
  oidc,
  open,
}: {
  profile: Profile;
  protections: Protection[];
  oidc: ReturnType<typeof useOidcAccount>;
  open: (panel: AccountPanel, skipPrompt?: boolean) => void;
}) {
  const byId = new Map(protections.map((item) => [item.id, item]));
  const activeCount = protections.filter((item) => item.active).length;
  const level = activeCount === protections.length ? 'strong' : activeCount <= 1 ? 'basic' : 'good';
  const pw = byId.get('password');
  const twoFactor = byId.get('twoFactor');
  const passkeys = byId.get('passkeys');
  const nextPrimary = profile.twoFactorEnabled
    ? passkeys && !passkeys.active
      ? 'passkeys'
      : null
    : 'twoFactor';

  return (
    <Card className="gap-3">
      <CardHeader className="gap-3 border-b pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">{t('account.protection')}</h2>
          <Badge variant={level === 'strong' ? 'success' : 'warning'}>
            {t(
              level === 'strong'
                ? 'account.protectionStrong'
                : level === 'good'
                  ? 'account.protectionGood'
                  : 'account.protectionBasic',
            )}
          </Badge>
        </div>
        <div
          role="img"
          aria-label={t('account.protectionMeter', {
            active: activeCount,
            total: protections.length,
          })}
          className="flex gap-1.5"
        >
          {protections.map((item, index) => (
            <span
              key={item.id}
              className={cn(
                'h-1.5 flex-1 rounded-full',
                index < activeCount ? 'bg-success' : 'bg-muted',
              )}
            />
          ))}
        </div>
      </CardHeader>
      <CardContent>
        <ul className="m-0 list-none divide-y divide-border/70 p-0">
          <SecurityRow
            icon={<Lock />}
            title={t('account.password')}
            description={t('account.passwordCardHint')}
            active={pw?.active}
            status={pw?.status}
            action={
              <Button type="button" variant="outline" size="sm" onClick={() => open('password')}>
                {t('account.changePassword')}
              </Button>
            }
          />
          <SecurityRow
            icon={<Smartphone />}
            title={t('account.twoFactor')}
            description={t('account.twoFactorDescription')}
            active={twoFactor?.active}
            status={twoFactor?.status}
            action={
              <Button
                type="button"
                size="sm"
                variant={nextPrimary === 'twoFactor' ? 'default' : 'outline'}
                onClick={() => open('twoFactor', !profile.twoFactorEnabled)}
              >
                {t(profile.twoFactorEnabled ? 'account.manage' : 'account.twoFactorEnable')}
              </Button>
            }
          />
          <SecurityRow
            icon={<KeyRound />}
            title={t('account.passkeys')}
            description={t('account.passkeysDescription')}
            active={passkeys?.active}
            status={passkeys?.status}
            action={
              <Button
                type="button"
                size="sm"
                variant={nextPrimary === 'passkeys' ? 'default' : 'outline'}
                onClick={() => open('passkeys', passkeys ? !passkeys.active : false)}
              >
                {passkeys && !passkeys.active && passkeys.action
                  ? passkeys.action.label
                  : t('account.manage')}
              </Button>
            }
          />
          {oidc.account && (
            <SecurityRow
              icon={<LogIn />}
              title={oidc.account.name ?? t('account.oidc')}
              description={t('account.oidcDescription')}
              active={Boolean(oidc.account.identity)}
              action={
                <Button type="button" variant="outline" size="sm" onClick={() => open('oidc')}>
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
        </ul>
      </CardContent>
    </Card>
  );
}
