import type { ReactNode } from 'react';
import { Button } from '@homora/ui/button';
import { OidcConfigForm } from '@/features/settings/account/oidc/oidc-config-form';
import { OidcForm } from '@/features/settings/account/oidc/oidc-form';
import { t } from '@/i18n/index';
import { Section } from './oidc-section';
import type { OidcConfirmation } from './use-oidc-confirmations';
import type { OidcAccount, OidcActions } from '../use-oidc';

/** The form that creates or changes the provider, with what else can be done meanwhile. */
export function OidcEditingView({
  oidc,
  account,
  editing,
  action,
  confirm,
  onChanged,
  onEditing,
  onAction,
}: {
  oidc: OidcActions;
  account: OidcAccount;
  editing: 'provider' | 'draft' | null;
  action: OidcConfirmation | null;
  confirm: (name: OidcConfirmation) => ReactNode;
  onChanged?: () => void;
  onEditing: (editing: 'provider' | 'draft' | null) => void;
  onAction: (action: OidcConfirmation) => void;
}) {
  const { provider, draft } = account;
  return (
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
        onSaved={() => onEditing(null)}
        onCancel={editing === null ? undefined : () => onEditing(null)}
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
            <Button type="button" variant="outline" onClick={() => onAction('discard')}>
              {t('account.oidcDiscard')}
            </Button>
          </div>
          {action === 'discard' && confirm('discard')}
        </div>
      )}
    </>
  );
}
