import { useState } from 'react';
import { capacity, type ResponseOf } from '@homora/contracts';
import { FormSelect, FormSelectOption } from '@homora/ui/form-select';
import { useApiQuery } from '@/lib/server-state';
import { t } from '@/i18n/index';
import { CapacityChart } from './capacity-chart';
import { CapacityForecast } from './capacity-forecast';

type Series = ResponseOf<typeof capacity.list>['series'][number];
const DAY = 86_400_000;
function HistoryData({ item, days, now }: { item: Series; days: 7 | 90 | 730; now: number }) {
  const resolution = days === 7 ? 'hour' : 'day';
  const history = useApiQuery(capacity.history, {
    params: { id: item.id },
    query: { from: Math.max(0, now - days * DAY), to: now, resolution },
  });
  // Sort a copy, keeping the cached response unchanged.
  const buckets = [...(history.data?.buckets ?? [])].sort((a, b) => a.at - b.at);
  if (history.isPending) return <p role="status">{t('capacity.loading')}</p>;
  if (history.isError) return <p role="alert">{t('capacitySettings.historyError')}</p>;
  if (buckets.length === 0) return <p>{t('capacitySettings.historyEmpty')}</p>;
  return (
    <CapacityChart
      buckets={buckets}
      from={now - days * DAY}
      span={days * DAY}
      interval={resolution === 'hour' ? 3_600_000 : DAY}
      policy={item.policy}
      truncated={history.data?.truncated ?? false}
    />
  );
}
export function CapacityHistory({ item }: { item: Series }) {
  const [days, setDays] = useState<7 | 90 | 730>(7);
  const [now] = useState(() => Date.now());
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <FormSelect
        aria-label={t('capacitySettings.details')}
        value={days}
        onChange={(event) => {
          const next = Number(event.target.value);
          if (next === 7 || next === 90 || next === 730) setDays(next);
        }}
      >
        <FormSelectOption value={7}>{t('capacitySettings.last7')}</FormSelectOption>
        <FormSelectOption value={90}>{t('capacitySettings.last90')}</FormSelectOption>
        <FormSelectOption value={730}>{t('capacitySettings.last730')}</FormSelectOption>
      </FormSelect>
      <HistoryData item={item} days={days} now={now} />
      {item.metric === 'disk' && <CapacityForecast id={item.id} />}
    </div>
  );
}
