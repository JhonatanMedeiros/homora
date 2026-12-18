import { Spinner } from '@homora/ui/spinner';
import { Button } from '@homora/ui/button';
import { Checkbox } from '@homora/ui/checkbox';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@homora/ui/field';
import { FormError } from '@/components/form-error';
import { PasswordInput } from '@/components/password-input';
import { SectionTitle } from '@/components/section-title';
import { t } from '@/i18n';
import { usePasswordForm } from './use-password-form';

export function PasswordForm({
  onChanged,
  embedded = false,
}: {
  onChanged: () => void;
  /** Inside a dialog that already shows the title. */
  embedded?: boolean;
}) {
  const {
    current,
    setCurrent,
    next,
    setNext,
    confirm,
    setConfirm,
    revokeOthers,
    setRevokeOthers,
    error,
    saving,
    submit,
  } = usePasswordForm(onChanged);

  return (
    <section
      aria-labelledby={embedded ? undefined : 'account-password'}
      className="flex flex-col gap-4"
    >
      {!embedded && <SectionTitle id="account-password">{t('account.password')}</SectionTitle>}
      <form
        onSubmit={(event) => {
          void submit(event);
        }}
        className="max-w-md"
      >
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="current-password">{t('account.currentPassword')}</FieldLabel>
            <PasswordInput
              id="current-password"
              required
              autoComplete="current-password"
              value={current}
              onChange={(event) => setCurrent(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="new-password">{t('account.newPassword')}</FieldLabel>
            <PasswordInput
              id="new-password"
              required
              minLength={8}
              autoComplete="new-password"
              value={next}
              onChange={(event) => setNext(event.target.value)}
            />
            <FieldDescription>{t('account.newPasswordHint')}</FieldDescription>
          </Field>
          <Field>
            <FieldLabel htmlFor="confirm-password">{t('account.confirmPassword')}</FieldLabel>
            <PasswordInput
              id="confirm-password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
            />
          </Field>
          <Field orientation="horizontal" className="items-start">
            <Checkbox
              id="revoke-others"
              checked={revokeOthers}
              onCheckedChange={(checked) => setRevokeOthers(checked === true)}
            />
            <div className="flex flex-col gap-1">
              <FieldLabel htmlFor="revoke-others">{t('account.revokeOthers')}</FieldLabel>
              <FieldDescription>{t('account.revokeOthersHint')}</FieldDescription>
            </div>
          </Field>
          <FormError>{error}</FormError>
          <div>
            <Button type="submit" variant="outline" disabled={saving}>
              {saving && <Spinner data-icon="inline-start" />}
              {t('account.changePassword')}
            </Button>
          </div>
        </FieldGroup>
      </form>
    </section>
  );
}
