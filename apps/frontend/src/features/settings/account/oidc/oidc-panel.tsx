import { useState } from 'react';
import { TriangleAlert } from 'lucide-react';
import { Alert, AlertDescription } from '@homora/ui/alert';
import { Button } from '@homora/ui/button';
import { OidcAddress } from '@/features/settings/account/oidc/oidc-uri';
import { t } from '@/i18n/index';
import { OidcEditingView } from './oidc-editing-view';
import { OidcProviderView } from './oidc-provider-view';
import { Section } from './oidc-section';
import type { OidcActions } from '../use-oidc';
import { useOidcConfirmations, type OidcConfirmation } from './use-oidc-confirmations';

/** The sign-in provider in Account: its configuration, its health and the linked identity. */
export function OidcPanel({ oidc, onChanged }: { oidc: OidcActions; onChanged?: () => void }) {
  const account = oidc.account!;
  const [editing, setEditing] = useState<'provider' | 'draft' | null>(null);
  const [action, setAction] = useState<OidcConfirmation | null>(null);
  const { provider, draft } = account;
  const showForm = editing !== null || (!provider && !account.unreadable);
  const otherOrigin = window.location.origin !== account.redirectOrigin;

  const confirm = useOidcConfirmations(oidc, account, onChanged, () => setAction(null));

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
        <OidcEditingView
          oidc={oidc}
          account={account}
          editing={editing}
          action={action}
          confirm={confirm}
          onChanged={onChanged}
          onEditing={setEditing}
          onAction={setAction}
        />
      ) : (
        <OidcProviderView
          oidc={oidc}
          account={account}
          action={action}
          confirm={confirm}
          onChanged={onChanged}
          onEdit={() => setEditing('provider')}
          onAction={setAction}
        />
      )}
    </div>
  );
}
