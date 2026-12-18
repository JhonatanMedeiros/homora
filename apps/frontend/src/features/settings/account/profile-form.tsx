import { Spinner } from '@homora/ui/spinner';
import { Button } from '@homora/ui/button';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { PasswordInput } from '@/components/password-input';
import { FormError } from '@/components/form-error';
import { SectionTitle } from '@/components/section-title';
import { t } from '@/i18n';
import { useProfileForm } from './use-profile-form';
import type { Profile } from './account-model';

export function ProfileForm({
  profile,
  onChange,
  onDone,
  embedded = false,
}: {
  profile: Profile;
  onChange: (profile: Profile) => void;
  /** Everything asked for was saved. */
  onDone?: () => void;
  /** Inside a dialog that already shows the title. */
  embedded?: boolean;
}) {
  const {
    name,
    setName,
    email,
    setEmail,
    password,
    setPassword,
    error,
    saving,
    ready,
    emailChanged,
    submit,
  } = useProfileForm(profile, onChange, onDone);

  return (
    <section
      aria-labelledby={embedded ? undefined : 'account-profile'}
      className="flex flex-col gap-4"
    >
      {!embedded && <SectionTitle id="account-profile">{t('account.profile')}</SectionTitle>}
      <form
        onSubmit={(event) => {
          void submit(event);
        }}
        className="max-w-md"
      >
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="account-name">{t('account.name')}</FieldLabel>
            <Input
              id="account-name"
              required
              maxLength={80}
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="account-email">{t('account.email')}</FieldLabel>
            <Input
              id="account-email"
              type="email"
              required
              maxLength={254}
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <FieldDescription>{t('account.emailHint')}</FieldDescription>
          </Field>
          {emailChanged && (
            <Field>
              <FieldLabel htmlFor="account-email-password">
                {t('account.currentPassword')}
              </FieldLabel>
              <PasswordInput
                id="account-email-password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <FieldDescription>{t('account.emailChangeHint')}</FieldDescription>
            </Field>
          )}
          <FormError>{error}</FormError>
          <div>
            <Button type="submit" disabled={!ready}>
              {saving && <Spinner data-icon="inline-start" />}
              {t('account.saveProfile')}
            </Button>
          </div>
        </FieldGroup>
      </form>
    </section>
  );
}
