import { LoadingRegion } from '@/components/skeletons';
import { LoadErrorAlert } from '@/components/load-error-alert';
import { Skeleton } from '@homora/ui/skeleton';
import { t } from '@/i18n';
import { apiErrorText } from '@/lib/api-client';

/** First load and failure of a knowledge screen; with data in hand it renders nothing. */
export function QueryState({
  query,
}: {
  query: { data: unknown; error: unknown; isError: boolean; refetch: () => unknown };
}) {
  if (query.data !== undefined) return null;
  if (query.isError)
    return (
      <LoadErrorAlert
        message={apiErrorText(query.error, t('knowledge.loadError'))}
        onRetry={() => void query.refetch()}
      />
    );
  return (
    <LoadingRegion label={t('knowledge.loading')} className="flex flex-col gap-3">
      <Skeleton className="h-24 w-full motion-reduce:animate-none" />
      <Skeleton className="h-24 w-full motion-reduce:animate-none" />
    </LoadingRegion>
  );
}
