import { KeyRound, LogIn } from 'lucide-react';
import { Button } from '@homora/ui/button';
import { Spinner } from '@homora/ui/spinner';
import { t } from '@/i18n';
import type { useAuthPage } from './use-auth-page';

type Auth = ReturnType<typeof useAuthPage>;

/** The submit button, and the other ways in: a passkey or the single sign-on provider. */
export function SignInActions({
  auth,
  status,
}: {
  auth: Auth;
  status: NonNullable<Auth['status']>;
}) {
  const { onPasskey, onOidc, passkey, oidc, busy, startPasskey, startOidc } = auth;
  return (
    <>
      <Button type="submit" disabled={busy}>
        {busy && <Spinner data-icon="inline-start" />}
        {busy
          ? t('auth.submitting')
          : status.configured
            ? t('auth.signIn')
            : t('auth.createAccount')}
      </Button>
      {passkey === 'available' && onPasskey && (
        <Button type="button" variant="outline" disabled={busy} onClick={() => void startPasskey()}>
          <KeyRound data-icon="inline-start" />
          {t('auth.passkeySignIn')}
        </Button>
      )}
      {oidc && onOidc && (
        <Button type="button" variant="outline" disabled={busy} onClick={() => void startOidc()}>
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
    </>
  );
}
