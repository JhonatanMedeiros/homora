import { Button } from '@homora/ui/button';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { Spinner } from '@homora/ui/spinner';
import { FormError } from '@/components/form-error';
import { PasswordInput } from '@/components/password-input';
import { SectionTitle } from '@/components/section-title';
import { t } from '@/i18n/index';

import { PasskeysList } from './passkeys-list';
import { usePasskeysForm } from './use-passkeys-form';

export function PasskeysForm(props: {
  twoFactorEnabled: boolean;
  /** A passkey was removed; the server ended the other sessions. */
  onChanged?: () => void;
  /** The number of passkeys, once known and after every change. */
  onCountChange?: (count: number) => void;
  /** Inside a dialog that already shows the title. */
  embedded?: boolean;
  /** Opens straight at the add step, for a button that already said so. */
  startAdding?: boolean;
}) {
  const {
    twoFactorEnabled,
    embedded,
    passkeys,
    stage,
    name,
    setName,
    password,
    setPassword,
    error,
    busy,
    origins,
    availability,
    reset,
    submit,
    targetName,
  } = usePasskeysForm(props);
  return (
    <section
      aria-labelledby={embedded ? undefined : 'account-passkeys'}
      className="flex flex-col gap-4"
    >
      {!embedded && (
        <SectionTitle id="account-passkeys" count={passkeys?.length}>
          {t('account.passkeys')}
        </SectionTitle>
      )}
      <div className="flex max-w-md flex-col gap-4">
        <p className="text-sm text-muted-foreground">{t('account.passkeysDescription')}</p>
        {availability === 'no-browser' && (
          <p role="status" className="text-sm">
            {t('account.passkeyNoBrowser')}
          </p>
        )}
        {availability === 'wrong-origin' && (
          <p role="status" className="text-sm">
            {t('account.passkeyWrongOrigin', {
              origins: origins?.join(', ') ?? '',
              current: window.location.origin,
            })}
          </p>
        )}
        {twoFactorEnabled && (
          <p className="text-sm text-muted-foreground">{t('account.passkeysTwoFactorNote')}</p>
        )}

        {passkeys && passkeys.length === 0 && stage.name === 'idle' && (
          <p className="text-sm text-muted-foreground">{t('account.passkeysEmpty')}</p>
        )}
        {passkeys && passkeys.length > 0 && <PasskeysList passkeys={passkeys} reset={reset} />}

        {stage.name === 'idle' && availability === 'available' && (
          <div>
            <Button type="button" variant="outline" onClick={() => reset({ name: 'add' })}>
              {t('account.passkeyAdd')}
            </Button>
          </div>
        )}

        {stage.name !== 'idle' && (
          <form
            onSubmit={submit}
            aria-label={stage.name === 'add' ? t('account.passkeyAdd') : undefined}
          >
            <FieldGroup>
              {stage.name === 'remove' && (
                <p className="font-medium">
                  {t('account.passkeyRemoveTitle', { name: targetName })}
                </p>
              )}
              {stage.name !== 'remove' && (
                <Field>
                  <FieldLabel htmlFor="passkey-name">
                    {stage.name === 'rename'
                      ? t('account.passkeyRenameLabel', { name: targetName })
                      : t('account.passkeyName')}
                  </FieldLabel>
                  <Input
                    id="passkey-name"
                    autoFocus
                    required={stage.name === 'rename'}
                    maxLength={60}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                  />
                  {stage.name === 'add' && (
                    <FieldDescription>{t('account.passkeyNameHint')}</FieldDescription>
                  )}
                </Field>
              )}
              {stage.name !== 'rename' && (
                <Field>
                  <FieldLabel htmlFor="passkey-password">{t('account.currentPassword')}</FieldLabel>
                  <PasswordInput
                    id="passkey-password"
                    required
                    autoFocus={stage.name === 'remove'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                  <FieldDescription>
                    {stage.name === 'add'
                      ? t('account.passkeyPasswordHint')
                      : t('account.passkeyRemoveHint')}
                  </FieldDescription>
                </Field>
              )}
              {stage.name === 'remove' && passkeys?.length === 1 && (
                <p className="text-sm text-muted-foreground">{t('account.passkeyRemoveLast')}</p>
              )}
              <FormError>{error}</FormError>
              <div className="flex gap-2">
                <Button
                  type="submit"
                  variant={stage.name === 'remove' ? 'destructive' : 'default'}
                  disabled={busy}
                >
                  {busy && <Spinner data-icon="inline-start" />}
                  {stage.name === 'add'
                    ? t('account.passkeyCreate')
                    : stage.name === 'rename'
                      ? t('account.passkeySave')
                      : t('account.passkeyRemove')}
                </Button>
                <Button type="button" variant="ghost" onClick={() => reset()}>
                  {t('account.passkeyCancel')}
                </Button>
              </div>
            </FieldGroup>
          </form>
        )}

        {stage.name === 'idle' && <FormError>{error}</FormError>}
        <p className="text-sm text-muted-foreground">{t('account.passkeyLost')}</p>
      </div>
    </section>
  );
}
