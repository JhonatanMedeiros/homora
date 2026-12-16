import { TriangleAlert } from 'lucide-react';
import { Alert, AlertDescription } from '@homora/ui/alert';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { FormError } from '@/components/form-error';
import { PasswordInput } from '@/components/password-input';
import { OidcAddress } from '@/features/settings/account/oidc/oidc-uri';
import { t } from '@/i18n/index';
import { OidcConfigActions } from './oidc-config-actions';
import type { OidcAccount, OidcActions } from '../use-oidc';
import { useOidcConfigForm } from './use-oidc-config-form';

/**
 * Creates or changes the provider. It saves a draft while the client ID or secret is missing,
 * which is enough to register the redirect URL at the provider and come back.
 */
export function OidcConfigForm({
  account,
  fromDraft,
  onSave,
  onSaved,
  onCancel,
}: {
  account: OidcAccount;
  /** Starts from the draft instead of the provider in use. */
  fromDraft: boolean;
  onSave: OidcActions['save'];
  onSaved: () => void;
  onCancel?: () => void;
}) {
  const {
    issuer,
    setIssuer,
    clientId,
    setClientId,
    clientSecret,
    setClientSecret,
    name,
    setName,
    password,
    setPassword,
    error,
    busy,
    secretKept,
    complete,
    redirectUri,
    mustConfirm,
    submit,
  } = useOidcConfigForm({ account, fromDraft, onSave, onSaved });

  return (
    <form onSubmit={(event) => void submit(event)} aria-label={t('account.oidcConfiguration')}>
      <FieldGroup>
        {account.source === 'environment' && (
          <p className="text-sm text-muted-foreground">{t('account.oidcOverrideHint')}</p>
        )}
        <Field>
          <FieldLabel htmlFor="oidc-issuer">{t('account.oidcIssuer')}</FieldLabel>
          <Input
            id="oidc-issuer"
            type="url"
            required
            maxLength={2048}
            autoComplete="off"
            spellCheck={false}
            value={issuer}
            onChange={(event) => setIssuer(event.target.value)}
          />
          <FieldDescription>{t('account.oidcIssuerHint')}</FieldDescription>
        </Field>
        <Field>
          <FieldLabel>{t('account.oidcRedirectUri')}</FieldLabel>
          {redirectUri ? (
            <OidcAddress value={redirectUri} />
          ) : (
            <p className="rounded-lg border border-dashed px-3 py-2 text-sm text-muted-foreground">
              {t('account.oidcRedirectUriPending')}
            </p>
          )}
          <FieldDescription>{t('account.oidcRedirectUriHint')}</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="oidc-client-id">{t('account.oidcClientId')}</FieldLabel>
          <Input
            id="oidc-client-id"
            maxLength={256}
            autoComplete="off"
            spellCheck={false}
            value={clientId}
            onChange={(event) => setClientId(event.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="oidc-client-secret">{t('account.oidcClientSecret')}</FieldLabel>
          <PasswordInput
            id="oidc-client-secret"
            maxLength={1024}
            autoComplete="off"
            value={clientSecret}
            onChange={(event) => setClientSecret(event.target.value)}
          />
          <FieldDescription>
            {t(secretKept ? 'account.oidcSecretKept' : 'account.oidcSecretHint')}
          </FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="oidc-name">{t('account.oidcButtonName')}</FieldLabel>
          <Input
            id="oidc-name"
            maxLength={40}
            autoComplete="off"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <FieldDescription>{t('account.oidcButtonNameHint')}</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="oidc-config-password">{t('account.currentPassword')}</FieldLabel>
          <PasswordInput
            id="oidc-config-password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </Field>
        {mustConfirm && (
          <Alert variant="destructive">
            <TriangleAlert />
            <AlertDescription>{t('account.oidcIssuerChange')}</AlertDescription>
          </Alert>
        )}
        <FormError>{error}</FormError>
        <OidcConfigActions
          busy={busy}
          mustConfirm={mustConfirm}
          complete={complete}
          onCancel={onCancel}
        />
      </FieldGroup>
    </form>
  );
}
