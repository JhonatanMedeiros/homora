/** What is failing now, the likely cause with its limits, and the whole evidence on request. */
import { networkImpactRoutes } from '@homora/contracts';
import { Card, CardContent, CardHeader, CardTitle } from '@homora/ui/card';
import { Skeleton } from '@homora/ui/skeleton';
import { cn } from '@homora/ui/lib/utils';
import { LoadErrorAlert } from '@/components/load-error-alert';
import { LoadingRegion } from '@/components/skeletons';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { FailingNow } from './failing-now';

export function FailureNotice() {
  const { data, isError, refetch } = useApiQuery(
    networkImpactRoutes.get,
    { query: {} },
    { refetchInterval: 60_000 },
  );
  const failing = (data?.failing ?? 0) > 0;
  const confirmed = data ? data.failing - data.unconfirmed : 0;
  const quietButUnsure =
    !failing &&
    data?.gaps.some((gap) =>
      ['measurement-held', 'stale-checks', 'stale-references'].includes(gap),
    );
  return (
    <Card className={cn(confirmed > 0 && 'border-l-[3px] border-l-destructive')}>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {confirmed > 0 && !isError
            ? t('impact.failingNow', { count: confirmed })
            : t('impact.title')}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2 text-sm">
        {isError && <LoadErrorAlert message={t('impact.failed')} onRetry={() => void refetch()} />}
        {!data && !isError && (
          <LoadingRegion label={t('impact.loading')}>
            <Skeleton className="h-16 w-full" />
          </LoadingRegion>
        )}
        {data && !failing ? (
          <p>{t(quietButUnsure ? 'impact.noneConfirmed' : 'impact.none')}</p>
        ) : null}
        {data && (failing || quietButUnsure) ? <FailingNow report={data} /> : null}
      </CardContent>
    </Card>
  );
}
