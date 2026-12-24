import { Link, useLocation } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { capacity } from '@homora/contracts';
import { PageHeader } from '@/components/page-header';
import { StatusLight } from '@/components/status-light';
import { DetailsSkeleton } from '@/components/skeletons';
import { useApiQuery } from '@/lib/server-state';
import { formatDateTime, t } from '@/i18n/index';
import { DetailPanels } from './capacity-detail-panels';
import { labelOf, metricLabel, percent, stateOf, usageOf, type Series } from './capacity-state';

function DetailHeader({ item, error }: { item: Series; error: boolean }) {
  return (
    <PageHeader
      title={item.resourceName}
      description={
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <StatusLight state={stateOf(item, error)} label={labelOf(item, error)} />
          <span>{metricLabel(item.metric)}</span>
          {item.last && (
            <span>{t('capacity.observed', { time: formatDateTime(item.last.observedAt) })}</span>
          )}
        </span>
      }
      actions={<span className="font-mono text-3xl tabular-nums">{percent(usageOf(item))}</span>}
    />
  );
}

export function CapacityDetail({ id }: { id: string }) {
  const list = useApiQuery(capacity.list, undefined, { refetchInterval: 60_000 });
  const location = useLocation();
  const item = list.data?.series.find((series) => series.id === id);
  return (
    <section aria-label={t('capacitySettings.title')} className="flex min-w-0 flex-col gap-4">
      <Link
        to="/manage/capacity"
        className="flex w-fit items-center gap-1 rounded-md text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11"
      >
        <ArrowLeft aria-hidden="true" className="size-4" />
        {t('capacitySettings.title')}
      </Link>
      {location.state?.ruleFailed === true && (
        <p role="alert" className="text-sm text-destructive">
          {t('capacitySettings.defaultRuleError')}
        </p>
      )}
      {list.isPending ? (
        <DetailsSkeleton label={t('capacity.loading')} />
      ) : item ? (
        <>
          <DetailHeader item={item} error={list.isError} />
          <DetailPanels key={item.id} item={item} />
        </>
      ) : (
        <p role="alert">{t(list.data ? 'capacitySettings.notFound' : 'capacity.error')}</p>
      )}
    </section>
  );
}
