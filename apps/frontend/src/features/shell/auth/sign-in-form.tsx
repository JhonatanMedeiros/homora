import { CardContent, CardDescription, CardHeader } from '@homora/ui/card';
import { Checkbox } from '@homora/ui/checkbox';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { FormError } from '@/components/form-error';
import { PasswordInput } from '@/components/password-input';
import { t } from '@/i18n';
import { ForgotPassword } from './forgot-password';
import { SignInActions } from './sign-in-actions';
import type { useAuthPage } from './use-auth-page';

type Auth = ReturnType<typeof useAuthPage>;

/** The sign-in form, or the first-run form that creates the administrator. */
export function SignInForm({ auth, status }: { auth: Auth; status: NonNullable<Auth['status']> }) {
  const {
    error,
    notice,
    name,
    setName,
    email,
    setEmail,
    password,
    setPassword,
    confirmation,
    setConfirmation,
    setConfirmTouched,
    rememberMe,
    setRememberMe,
    showMismatch,
    submit,
  } = auth;
  return (
    <>
      <CardHeader>
        <h1 className="text-2xl">
          {status.configured ? t('auth.welcomeBack') : t('auth.createAdmin')}
        </h1>
        <CardDescription>
          {status.configured ? t('auth.signInHint') : t('auth.setupHint')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={(e) => void submit(e)}>
          <FieldGroup>
            {notice && (
              <p role="status" className="rounded-lg border bg-muted px-3 py-2 text-sm">
                {notice}
              </p>
            )}
            {!status.configured && (
              <Field>
                <FieldLabel htmlFor="name">{t('auth.name')}</FieldLabel>
                <Input
                  id="name"
                  autoFocus
                  required
                  maxLength={80}
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </Field>
            )}
            <Field>
              <FieldLabel htmlFor="email">{t('auth.email')}</FieldLabel>
              <Input
                id="email"
                type="email"
                autoFocus={status.configured}
                required
                maxLength={254}
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="password">{t('auth.password')}</FieldLabel>
              <PasswordInput
                id="password"
                required
                minLength={8}
                maxLength={1024}
                autoComplete={status.configured ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              {!status.configured && (
                <FieldDescription>{t('auth.passwordRequirement')}</FieldDescription>
              )}
            </Field>
            {!status.configured && (
              <Field>
                <FieldLabel htmlFor="confirm-password">{t('auth.confirmPassword')}</FieldLabel>
                <PasswordInput
                  id="confirm-password"
                  required
                  minLength={8}
                  maxLength={1024}
                  autoComplete="new-password"
                  value={confirmation}
                  aria-invalid={showMismatch || undefined}
                  onBlur={() => setConfirmTouched(true)}
                  onChange={(e) => setConfirmation(e.target.value)}
                />
                {showMismatch && <FormError>{t('auth.passwordMismatch')}</FormError>}
              </Field>
            )}
            {status.configured && (
              <Field orientation="horizontal">
                <FieldLabel
                  htmlFor="remember-me"
                  className="flex w-fit cursor-pointer items-center gap-2 pointer-coarse:min-h-11"
                >
                  <Checkbox
                    id="remember-me"
                    checked={rememberMe}
                    onCheckedChange={(checked) => setRememberMe(checked === true)}
                  />
                  <span>{t('auth.rememberMe')}</span>
                </FieldLabel>
              </Field>
            )}
            {error && <FormError>{error}</FormError>}
            <SignInActions auth={auth} status={status} />
          </FieldGroup>
        </form>
        {status.configured && <ForgotPassword />}
      </CardContent>
    </>
  );
}
