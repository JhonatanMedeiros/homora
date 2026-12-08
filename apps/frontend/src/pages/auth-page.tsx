import { LocaleSwitcher } from '@/components/locale-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import { VersionFooter } from '@/components/version-footer';
import { BrandMark } from '@/components/brand-mark';
import { Card } from '@homora/ui/card';
import { ConnectingCard, RedirectingCard } from '@/features/shell/auth/auth-cards';
import { AuthPreviewStrip, AuthShowcase } from '@/features/shell/auth/auth-showcase';
import { SignInForm } from '@/features/shell/auth/sign-in-form';
import { TwoFactorChallenge } from '@/features/shell/auth/two-factor-challenge';
import { useAuthPage, type Props } from '@/features/shell/auth/use-auth-page';

export function AuthPage(props: Props) {
  const auth = useAuthPage(props);
  const { status, error, challenge, onVerify, onCancelChallenge, onRetry, redirecting } = auth;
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
              <RedirectingCard provider={redirecting} />
            ) : status ? (
              <SignInForm auth={auth} status={status} />
            ) : (
              <ConnectingCard error={error} onRetry={onRetry} />
            )}
          </Card>
          <VersionFooter />
        </div>
      </div>
    </main>
  );
}
