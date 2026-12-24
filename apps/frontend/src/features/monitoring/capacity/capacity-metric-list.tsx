import { capacity } from '@homora/contracts';
import { StatusLight } from '@/components/status-light';
import { RowListSkeleton } from '@/components/skeletons';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { CapacityRow } from './capacity-row';
import { stateOf, type Series } from './capacity-state';

const counted = [
  ['unavailable', 'capacity.critical'],
  ['degraded', 'capacity.attention'],
  ['available', 'capacity.normal'],
  ['unknown', 'capacitySettings.noReading'],
] as const;

function Counts({ series, error }: { series: Series[]; error: boolean }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
      {counted.map(([state, label]) => {
        const total = series.filter((item) => stateOf(item, error) === state).length;
        return total === 0 ? null : (
          <li key={state}>
            <StatusLight state={state} label={`${t(label)}: ${total}`} />
          </li>
        );
      })}
    </ul>
  );
}

export function MetricList() {
  const list = useApiQuery(capacity.list, undefined, { refetchInterval: 60_000 });
  if (list.isPending) return <RowListSkeleton label={t('capacity.loading')} />;
  if (!list.data) return <p role="alert">{t('capacity.error')}</p>;
  if (list.data.series.length === 0)
    return <p className="text-sm text-muted-foreground">{t('capacity.empty')}</p>;
  return (
    <div className="flex flex-col gap-3">
      {list.isError && <p role="status">{t('capacity.refreshError')}</p>}
      <Counts series={list.data.series} error={list.isError} />
      <ul
        aria-label={t('capacitySettings.metricList')}
        className="m-0 list-none overflow-hidden rounded-lg border bg-card p-0"
      >
        {list.data.series.map((item) => (
          <CapacityRow key={item.id} item={item} error={list.isError} />
        ))}
      </ul>
    </div>
  );
}
