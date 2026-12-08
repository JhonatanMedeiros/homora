import { Alert, AlertDescription } from '@homora/ui/alert';
import { Button } from '@homora/ui/button';
import { Skeleton } from '@homora/ui/skeleton';
import { LoadingRegion } from '@/components/skeletons';
import { t } from '@/i18n';

/** Whether the notes are examples, still loading, or could not be loaded. */
export function ReleaseStatus({
  demo,
  status,
  retry,
}: {
  demo: boolean;
  status: 'loading' | 'ready' | 'error';
  retry: () => void;
}) {
  return (
    <>
      {demo && (
        <Alert>
          <AlertDescription>{t('releases.demo')}</AlertDescription>
        </Alert>
      )}
      {status === 'loading' && (
        <LoadingRegion label={t('releases.loading')} className="flex flex-col gap-3">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-40 w-full" />
        </LoadingRegion>
      )}
      {status === 'error' && (
        <Alert>
          <AlertDescription>
            {t('releases.unavailable')}{' '}
            <Button variant="outline" size="sm" onClick={retry}>
              {t('releases.retry')}
            </Button>
          </AlertDescription>
        </Alert>
      )}
    </>
  );
}
