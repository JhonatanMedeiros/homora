import { networkWifiRoutes } from '@homora/contracts';
import { Skeleton } from '@homora/ui/skeleton';
import { LoadingRegion } from '@/components/skeletons';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n';
import { useInternetStatus } from '@/features/monitoring/network/index';
import { sourcePollMs } from '../devices/index';

/** The state of the internet and of the access points, in a sentence. */
export function Headline() {
  const { status, isError } = useInternetStatus();
  const wifi = useApiQuery(networkWifiRoutes.list, undefined, { refetchInterval: sourcePollMs });
  if (!status && !isError)
    return (
      <LoadingRegion label={t('common.loading')}>
        <Skeleton className="h-6 w-64 max-w-full" />
      </LoadingRegion>
    );
  // Only a current reading says that one is down now.
  const down = wifi.isError
    ? 0
    : (wifi.data?.sources ?? [])
        .filter((source) => source.collection?.current)
        .flatMap((source) => source.collection?.reading?.accessPoints ?? [])
        .filter((point) => point.state === 'disconnected').length;
  const internet = t(`netdash.headline.${isError ? 'stale' : status!.state}`);
  return (
    <h2 className="m-0 text-xl break-words">
      {[internet, down > 0 ? t('netdash.headline.apDown', { count: down }) : '']
        .filter(Boolean)
        .join(' ')}
    </h2>
  );
}
