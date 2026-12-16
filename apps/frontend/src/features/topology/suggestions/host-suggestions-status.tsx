import { Alert, AlertDescription } from '@homora/ui/alert';
import { Button } from '@homora/ui/button';
import { Spinner } from '@homora/ui/spinner';
import { EmptyNote } from '@/components/empty-note';
import { FormError } from '@/components/form-error';
import { t } from '@/i18n/index';

/** Whether the suggestions are loading, failed, partial or empty. */
export function HostSuggestionsStatus({
  status,
  partial,
  error,
  empty,
  onRetry,
}: {
  status: 'idle' | 'loading' | 'ready' | 'error';
  partial: boolean;
  error: string | null;
  empty: boolean;
  onRetry: () => void;
}) {
  return (
    <>
      <div role="status" className="empty:hidden">
        {status === 'loading' && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Spinner /> {t('hosts.suggest.loading')}
          </p>
        )}
      </div>
      {status === 'error' && (
        <div className="flex flex-col items-start gap-2">
          <FormError>{t('hosts.suggest.error')}</FormError>
          <Button type="button" variant="outline" onClick={() => onRetry()}>
            {t('hosts.retry')}
          </Button>
        </div>
      )}
      {partial && (
        <Alert>
          <AlertDescription>{t('hosts.suggest.partial')}</AlertDescription>
        </Alert>
      )}
      <FormError>{error}</FormError>
      {status === 'ready' && empty && <EmptyNote>{t('hosts.suggest.empty')}</EmptyNote>}
    </>
  );
}
