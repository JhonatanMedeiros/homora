import { Button } from '@homora/ui/button';
import { CardContent } from '@homora/ui/card';
import { Spinner } from '@homora/ui/spinner';
import { t } from '@/i18n';

/** Shown while the browser leaves for the single sign-on provider. */
export function RedirectingCard({ provider }: { provider: string }) {
  return (
    <CardContent className="flex flex-col items-start gap-4">
      <p role="status" className="flex items-center gap-2 text-muted-foreground">
        <Spinner />
        {t('auth.oidcRedirecting', { name: provider })}
      </p>
      <Button variant="link" className="px-0" asChild>
        <a href="/login?local=1">{t('auth.oidcUsePassword')}</a>
      </Button>
    </CardContent>
  );
}

/** Shown until the server answers, or when it cannot be reached. */
export function ConnectingCard({ error, onRetry }: { error: string; onRetry?: () => void }) {
  return (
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
  );
}
