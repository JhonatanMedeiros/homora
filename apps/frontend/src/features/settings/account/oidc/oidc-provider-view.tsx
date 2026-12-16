import type { ReactNode } from 'react';
import { Button } from '@homora/ui/button';
import { Field, FieldLabel } from '@homora/ui/field';
import { OidcAddress } from '@/features/settings/account/oidc/oidc-uri';
import { t } from '@/i18n/index';
import { Behaviour } from './oidc-behaviour';
import { Health } from './oidc-health';
import { Section } from './oidc-section';
import type { OidcConfirmation } from './use-oidc-confirmations';
import { OidcForm } from '@/features/settings/account/oidc/oidc-form';
import type { OidcAccount, OidcActions } from '../use-oidc';

/** A provider that is set up: its health, linked identity, behaviour, details and what can be done. */
export function OidcProviderView({
  oidc,
  account,
  action,
  confirm,
  onChanged,
  onEdit,
  onAction,
}: {
  oidc: OidcActions;
  account: OidcAccount;
  action: OidcConfirmation | null;
  confirm: (name: OidcConfirmation) => ReactNode;
  onChanged?: () => void;
  onEdit: () => void;
  onAction: (action: OidcConfirmation) => void;
}) {
  const { provider } = account;
  return (
    <>
      {provider && !account.disabled && <Health account={account} onTest={oidc.test} />}
      {account.disabled && (
        <p role="status" className="text-sm">
          {t('account.oidcDisabled')}
        </p>
      )}
      {(provider || account.identity) && (
        <Section title={t('account.oidcIdentity')}>
          <OidcForm
            account={account}
            onLink={oidc.link}
            onUnlink={oidc.unlink}
            onChanged={onChanged}
            linkBlocked={
              account.enabled
                ? account.health.status === 'failing'
                  ? t('account.oidcLinkNeedsWorking')
                  : undefined
                : t('account.oidcLinkNeedsEnabled')
            }
          />
        </Section>
      )}
      {provider && (
        <>
          <Behaviour
            key={`${account.autoRedirect}-${account.longSession}`}
            account={account}
            onSave={oidc.setPreferences}
          />
          <Section
            title={t('account.oidcConfiguration')}
            action={
              <Button type="button" variant="outline" size="sm" onClick={() => onEdit()}>
                {t('account.oidcEdit')}
              </Button>
            }
          >
            <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-[10rem_1fr]">
              <dt className="text-muted-foreground">{t('account.oidcIssuer')}</dt>
              <dd className="break-all font-mono text-xs">{provider.issuer}</dd>
              <dt className="text-muted-foreground">{t('account.oidcClientId')}</dt>
              <dd className="break-all font-mono text-xs">{provider.clientId}</dd>
              <dt className="text-muted-foreground">{t('account.oidcClientSecret')}</dt>
              <dd>{t('account.oidcSecretConfigured')}</dd>
              <dt className="text-muted-foreground">{t('account.oidcButtonName')}</dt>
              <dd>{provider.name}</dd>
            </dl>
            {account.redirectUri && (
              <Field>
                <FieldLabel>{t('account.oidcRedirectUri')}</FieldLabel>
                <OidcAddress value={account.redirectUri} />
              </Field>
            )}
          </Section>
        </>
      )}
      <div className="flex flex-wrap justify-between gap-2 border-t pt-4">
        {account.source === 'saved' ? (
          <Button type="button" variant="destructive" onClick={() => onAction('remove')}>
            {t('account.oidcRemove')}
          </Button>
        ) : (
          <span />
        )}
        {provider && (
          <Button
            type="button"
            variant="outline"
            onClick={() => onAction(account.disabled ? 'enable' : 'disable')}
          >
            {t(account.disabled ? 'account.oidcEnable' : 'account.oidcDisable')}
          </Button>
        )}
      </div>
      {action && action !== 'discard' && confirm(action)}
    </>
  );
}
