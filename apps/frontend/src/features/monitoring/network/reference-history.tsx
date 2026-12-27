/** The checks of the last 24 hours of one reference, as the bars every monitor has. */
import { services } from '@homora/contracts';
import type { ConnectivityReference } from '@homora/widgets';
import { Skeleton } from '@homora/ui/skeleton';
import { LoadingRegion } from '@/components/skeletons';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { UptimeBars } from '../uptime/index';

/** A stretch with no check is grey: nothing measured is not an answer. */
export function ReferenceHistory({ item }: { item: ConnectivityReference }) {
  const history = useApiQuery(
    services.serviceUptime,
    { params: { id: String(item.id) }, query: { range: '24h' } },
    { refetchInterval: 60_000 },
  );
  if (!history.data)
    return history.isError ? (
      <p role="alert" className="text-xs">
        {t('network.history.failed')}
      </p>
    ) : (
      <LoadingRegion label={t('common.loading')}>
        <Skeleton className="h-6 w-full" />
      </LoadingRegion>
    );
  return (
    <>
      <UptimeBars summary={history.data} axis={false} />
      {history.isError ? <p className="text-xs">{t('network.history.stale')}</p> : null}
    </>
  );
}
