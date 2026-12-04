import { PasswordInput } from '@/components/password-input';
import { KeyRound, LogIn } from 'lucide-react';
import { LocaleSwitcher } from '@/components/locale-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import { VersionFooter } from '@/components/version-footer';
import { BrandMark } from '@/components/brand-mark';
import { FormError } from '@/components/form-error';
import { Button } from '@homora/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@homora/ui/card';
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@homora/ui/field';
import { Input } from '@homora/ui/input';
import { Checkbox } from '@homora/ui/checkbox';
import { Spinner } from '@homora/ui/spinner';
import { AuthPreviewStrip, AuthShowcase } from '@/features/shell/auth/auth-showcase';
import { ForgotPassword } from '@/features/shell/auth/forgot-password';
import { TwoFactorChallenge } from '@/features/shell/auth/two-factor-challenge';
import { t } from '@/i18n';

import { useAuthPage, Props } from '@/features/shell/auth/use-auth-page';

export function AuthPage(props: Props) {
  const {
    status,
    error,
    notice,
    challenge,
    onPasskey,
    onOidc,
    redirecting,
    onVerify,
    onCancelChallenge,
    onRetry,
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
    busy,
    showMismatch,
    passkey,
    oidc,
    startPasskey,
    startOidc,
    submit,
  } = useAuthPage(props);
  return (
    <main className="grid min-h-svh bg-background lg:grid-cols-[1.1fr_1fr]">
      <AuthShowcase />
      <div className="grid place-items-center p-4 sm:p-8 lg:p-12">
        <div className="flex w-full max-w-sm flex-col gap-6 2xl:max-w-md">
          <div className="flex items-center justify-between">
            <BrandMark className="text-2xl" />
            <div className="flex items-center gap-1">
              <ThemeToggle />
              <LocaleSwitcher />
            </div>
          </div>
          {status && !challenge && !redirecting && <AuthPreviewStrip />}
          <Card
            key={status && challenge && onVerify ? 'challenge' : 'form'}
            className="motion-panel"
          >
            {status && challenge && onVerify ? (
              <TwoFactorChallenge
                error={error}
                onVerify={onVerify}
                onCancel={onCancelChallenge ?? (() => {})}
              />
            ) : redirecting ? (
              <CardContent className="flex flex-col items-start gap-4">
                <p role="status" className="flex items-center gap-2 text-muted-foreground">
                  <Spinner />
                  {t('auth.oidcRedirecting', { name: redirecting })}
                </p>
                <Button variant="link" className="px-0" asChild>
                  <a href="/login?local=1">{t('auth.oidcUsePassword')}</a>
                </Button>
              </CardContent>
            ) : status ? (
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
                          <FieldLabel htmlFor="confirm-password">
                            {t('auth.confirmPassword')}
                          </FieldLabel>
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
                          <Checkbox
                            id="remember-me"
                            checked={rememberMe}
                            onCheckedChange={(checked) => setRememberMe(checked === true)}
                          />
                          <FieldLabel htmlFor="remember-me">{t('auth.rememberMe')}</FieldLabel>
                        </Field>
                      )}
                      {error && <FormError>{error}</FormError>}
                      <Button type="submit" disabled={busy}>
                        {busy && <Spinner data-icon="inline-start" />}
                        {busy
                          ? t('auth.submitting')
                          : status.configured
                            ? t('auth.signIn')
                            : t('auth.createAccount')}
                      </Button>
                      {passkey === 'available' && onPasskey && (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={busy}
                          onClick={() => void startPasskey()}
                        >
                          <KeyRound data-icon="inline-start" />
                          {t('auth.passkeySignIn')}
                        </Button>
                      )}
                      {oidc && onOidc && (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={busy}
                          onClick={() => void startOidc()}
                        >
                          <LogIn data-icon="inline-start" />
                          {t('auth.oidcSignIn', { name: oidc.name })}
                        </Button>
                      )}
                      {passkey && passkey !== 'available' && (
                        <p className="text-sm text-muted-foreground">
                          {passkey === 'no-browser'
                            ? t('auth.passkeyNoBrowser')
                            : t('auth.passkeyWrongOrigin', {
                                origins: status.passkey?.origins.join(', ') ?? '',
                              })}
                        </p>
                      )}
                    </FieldGroup>
                  </form>
                  {status.configured && <ForgotPassword />}
                </CardContent>
              </>
            ) : (
              <CardContent>
                <p role="status" className="flex items-center gap-2 text-muted-foreground">
                  {!error && <Spinner />}
                  {error || t('auth.connecting')}
                </p>
                {error && onRetry && (
                  <Button className="mt-4" onClick={onRetry}>
                    {t('error.retry')}
                  </Button>
                )}
              </CardContent>
            )}
          </Card>
          <VersionFooter />
        </div>
      </div>
    </main>
  );
}
