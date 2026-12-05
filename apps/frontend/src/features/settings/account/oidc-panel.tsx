import { useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { Alert, AlertDescription } from '@homora/ui/alert';
import { Button } from '@homora/ui/button';
import { Field, FieldLabel } from '@homora/ui/field';
import { OidcConfigForm } from '@/features/settings/account/oidc-config-form';
import { OidcForm } from '@/features/settings/account/oidc-form';
import { OidcAddress } from '@/features/settings/account/oidc-uri';
import { type OidcActions } from './use-oidc';
import { t } from '@/i18n';

import { ConfirmAction, Section, Health, Behaviour } from './oidc-panel-sections';
type Action = 'disable' | 'enable' | 'remove' | 'discard';

/** The sign-in provider in Account: its configuration, its health and the linked identity. */
export function OidcPanel({ oidc, onChanged }: { oidc: OidcActions; onChanged?: () => void }) {
  const account = oidc.account!;
  const [editing, setEditing] = useState<'provider' | 'draft' | null>(null);
  const [action, setAction] = useState<Action | null>(null);
  const { provider, draft } = account;
  const showForm = editing !== null || (!provider && !account.unreadable);
  const otherOrigin = window.location.origin !== account.redirectOrigin;

  const actions: Record<
    Action,
    { description: string; label: string; destructive?: boolean; run: OidcActions['remove'] }
  > = {
    disable: {
      description: t('account.oidcDisableHint'),
      label: t('account.oidcDisable'),
      run: (password) => oidc.setPreferences({ password, disabled: true }),
    },
    enable: {
      description: t('account.oidcEnableHint'),
      label: t('account.oidcEnable'),
      run: (password) => oidc.setPreferences({ password, disabled: false }),
    },
    remove: {
      description: t(
        account.environment ? 'account.oidcRemoveHintEnvironment' : 'account.oidcRemoveHint',
      ),
      label: t('account.oidcRemove'),
      destructive: true,
      run: async (password) => {
        const result = await oidc.remove(password);
        if (result === true) onChanged?.();
        return result;
      },
    },
    discard: {
      description: t('account.oidcDiscardHint'),
      label: t('account.oidcDiscard'),
      destructive: true,
      run: oidc.discardDraft,
    },
  };
  const confirm = (name: Action) => (
    <ConfirmAction
      key={name}
      description={actions[name].description}
      label={actions[name].label}
      destructive={actions[name].destructive}
      onConfirm={actions[name].run}
      onClose={() => setAction(null)}
    />
  );

  // `relative` keeps the switches' hidden inputs inside this scroll area: otherwise they stretch
  // the dialog, which then scrolls its own title out of view.
  return (
    <div className="relative flex min-h-0 flex-col gap-6 overflow-y-auto px-1 pb-1">
      <p className="text-sm text-muted-foreground">{t('account.oidcDescription')}</p>
      {account.unreadable && (
        <>
          <Alert variant="destructive">
            <TriangleAlert />
            <AlertDescription>{t('apiError.oidc-unreadable')}</AlertDescription>
          </Alert>
          {account.source !== 'saved' && (
            <div className="flex flex-col gap-3">
              <div>
                <Button type="button" variant="destructive" onClick={() => setAction('remove')}>
                  {t('account.oidcRemove')}
                </Button>
              </div>
              {action === 'remove' && confirm('remove')}
            </div>
          )}
        </>
      )}
      {account.source === 'environment' && (
        <p role="status" className="rounded-lg border bg-muted px-3 py-2 text-sm">
          {t('account.oidcFromEnvironment')}
        </p>
      )}
      {account.source === 'saved' && account.environment && (
        <p role="status" className="rounded-lg border bg-muted px-3 py-2 text-sm">
          {t('account.oidcOverridesEnvironment')}
        </p>
      )}
      {otherOrigin && (
        <p role="status" className="rounded-lg border bg-muted px-3 py-2 text-sm">
          {t('account.oidcOtherOrigin', { origin: account.redirectOrigin })}
        </p>
      )}
      {draft && editing === null && provider && (
        <Section title={t('account.oidcDraft')}>
          <p className="text-sm">{t('account.oidcDraftPending', { issuer: draft.issuer })}</p>
          <OidcAddress value={draft.redirectUri} />
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={() => setEditing('draft')}>
              {t('account.oidcCompleteDraft')}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setAction('discard')}>
              {t('account.oidcDiscard')}
            </Button>
          </div>
          {action === 'discard' && confirm('discard')}
        </Section>
      )}
      {showForm ? (
        <>
          <OidcConfigForm
            key={editing ?? 'new'}
            account={account}
            fromDraft={editing === 'draft' || (editing === null && !provider)}
            onSave={async (input) => {
              const result = await oidc.save(input);
              // A new issuer ends the other sessions.
              if (result === true) onChanged?.();
              return result;
            }}
            onSaved={() => setEditing(null)}
            onCancel={editing === null ? undefined : () => setEditing(null)}
          />
          {!provider && account.identity && (
            // A link outlives its configuration, so it can always be removed.
            <Section title={t('account.oidcIdentity')}>
              <OidcForm
                account={account}
                onLink={oidc.link}
                onUnlink={oidc.unlink}
                onChanged={onChanged}
              />
            </Section>
          )}
          {draft && !provider && (
            <div className="flex flex-col gap-3">
              <div>
                <Button type="button" variant="outline" onClick={() => setAction('discard')}>
                  {t('account.oidcDiscard')}
                </Button>
              </div>
              {action === 'discard' && confirm('discard')}
            </div>
          )}
        </>
      ) : (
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
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEditing('provider')}
                  >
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
              <Button type="button" variant="destructive" onClick={() => setAction('remove')}>
                {t('account.oidcRemove')}
              </Button>
            ) : (
              <span />
            )}
            {provider && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setAction(account.disabled ? 'enable' : 'disable')}
              >
                {t(account.disabled ? 'account.oidcEnable' : 'account.oidcDisable')}
              </Button>
            )}
          </div>
          {action && action !== 'discard' && confirm(action)}
        </>
      )}
    </div>
  );
}
