import { Button } from '@homora/ui/button';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Spinner } from '@homora/ui/spinner';
import { Switch } from '@homora/ui/switch';
import { FormError } from '@/components/form-error';
import { PasswordInput } from '@/components/password-input';
import { OidcAddress } from '@/features/settings/account/oidc/oidc-uri';
import { t } from '@/i18n/index';
import { Section } from './oidc-section';
import type { OidcAccount, OidcActions } from '../use-oidc';
import { useOidcBehaviour } from './use-oidc-behaviour';

type BehaviourProps = {
  account: OidcAccount;
  onSave: OidcActions['setPreferences'];
};

/** Automatic redirect and the length of a provider session. */
export function Behaviour({ account, onSave }: BehaviourProps) {
  const {
    autoRedirect,
    setAutoRedirect,
    longSession,
    setLongSession,
    password,
    setPassword,
    error,
    busy,
    available,
    changed,
    submit,
  } = useOidcBehaviour(account, onSave);

  return (
    <Section title={t('account.oidcBehaviour')}>
      <form onSubmit={(event) => void submit(event)} aria-label={t('account.oidcBehaviour')}>
        <FieldGroup>
          <Field orientation="horizontal">
            <div className="flex flex-1 flex-col gap-1">
              <FieldLabel htmlFor="oidc-auto">{t('account.oidcAutoRedirect')}</FieldLabel>
              <FieldDescription>
                {t(
                  available || autoRedirect
                    ? 'account.oidcAutoRedirectHint'
                    : 'account.oidcAutoRedirectBlocked',
                )}
              </FieldDescription>
            </div>
            <Switch
              id="oidc-auto"
              checked={autoRedirect}
              // Turning it off is always possible.
              disabled={!available && !autoRedirect}
              onCheckedChange={setAutoRedirect}
            />
          </Field>
          {autoRedirect && (
            <Field>
              <FieldLabel>{t('account.oidcPasswordAddress')}</FieldLabel>
              <OidcAddress value={`${account.redirectOrigin}/login?local=1`} />
              <FieldDescription>{t('account.oidcPasswordAddressHint')}</FieldDescription>
            </Field>
          )}
          <Field orientation="horizontal">
            <div className="flex flex-1 flex-col gap-1">
              <FieldLabel htmlFor="oidc-long">{t('account.oidcLongSession')}</FieldLabel>
              <FieldDescription>{t('account.oidcLongSessionHint')}</FieldDescription>
            </div>
            <Switch id="oidc-long" checked={longSession} onCheckedChange={setLongSession} />
          </Field>
          {changed && (
            <>
              <Field>
                <FieldLabel htmlFor="oidc-behaviour-password">
                  {t('account.currentPassword')}
                </FieldLabel>
                <PasswordInput
                  id="oidc-behaviour-password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </Field>
              <FormError>{error}</FormError>
              <div className="flex justify-end">
                <Button type="submit" disabled={busy}>
                  {busy && <Spinner data-icon="inline-start" />}
                  {t('account.oidcSaveBehaviour')}
                </Button>
              </div>
            </>
          )}
        </FieldGroup>
      </form>
    </Section>
  );
}
