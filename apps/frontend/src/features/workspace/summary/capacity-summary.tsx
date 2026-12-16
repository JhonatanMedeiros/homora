import { capacity, type ResponseOf } from '@homora/contracts';
import { Button } from '@homora/ui/button';
import { CompactBreakdown } from '@/components/compact-breakdown';
import { StatusLight } from '@/components/status-light';
import { useApiQuery } from '@/lib/server-state';
import { formatDateTime, getLocale, t } from '@/i18n';
import { SummaryCard } from '@/features/workspace/summary-cards';

type Series = ResponseOf<typeof capacity.list>['series'][number];
const rank = { critical: 0, attention: 1, normal: 3 } as const;
function priority(a: Series, b: Series) {
  const aRank = a.freshness === 'fresh' ? rank[a.severity ?? 'normal'] : 2;
  const bRank = b.freshness === 'fresh' ? rank[b.severity ?? 'normal'] : 2;
  return aRank - bRank || a.resourceName.localeCompare(b.resourceName);
}
function topCapacity(series: Series[]) {
  const top: Series[] = [];
  for (const item of series) {
    const before = top.findIndex((other) => priority(item, other) < 0);
    top.splice(before < 0 ? top.length : before, 0, item);
    if (top.length > 5) top.pop();
  }
  return top;
}

function stateOf(item: Series, error: boolean) {
  return error || item.freshness !== 'fresh'
    ? 'unknown'
    : item.severity === 'critical'
      ? 'unavailable'
      : item.severity === 'attention'
        ? 'degraded'
        : item.severity === 'normal'
          ? 'available'
          : 'unknown';
}
function labelOf(item: Series, error: boolean) {
  return error || item.freshness === 'stale'
    ? t('capacity.stale')
    : item.freshness === 'unavailable'
      ? t('capacity.unavailable')
      : item.severity === 'critical'
        ? t('capacity.critical')
        : item.severity === 'attention'
          ? t('capacity.attention')
          : item.severity === 'normal'
            ? t('capacity.normal')
            : t('capacity.noRule');
}
function CapacityRow({ item, error }: { item: Series; error: boolean }) {
  const state = stateOf(item, error);
  const label = labelOf(item, error);
  return (
    <li className="flex flex-col gap-1 text-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <strong className="break-words">
          {item.resourceName} ·{' '}
          {t(
            item.metric === 'cpu'
              ? 'capacity.cpu'
              : item.metric === 'memory'
                ? 'capacity.memory'
                : 'capacity.disk',
          )}
        </strong>
        <span className="font-mono tabular-nums">
          {item.last
            ? `${new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }).format((item.last.used / item.last.total) * 100)}%`
            : '—'}
        </span>
      </div>
      <StatusLight state={state} label={label} />
      {item.maintenanceStatus === 'active' && (
        <span className="text-xs text-muted-foreground">
          {t('capacitySettings.maintenanceActive')}
        </span>
      )}
      {item.maintenanceStatus === 'missing' && (
        <span className="text-xs text-muted-foreground">
          {t('capacitySettings.maintenanceMissing')}
        </span>
      )}
      {item.last && (
        <span className="text-xs text-muted-foreground">
          {t('capacity.observed', { time: formatDateTime(item.last.observedAt) })}
        </span>
      )}
    </li>
  );
}

/** A compact, optional view; age is independent from the last confirmed severity. */
export function CapacitySummary({ onManage }: { onManage: () => void }) {
  const query = useApiQuery(capacity.list, undefined, { refetchInterval: 60_000 });
  const items = topCapacity(query.data?.series ?? []);
  if (!query.isPending && !query.isError && items.length === 0) {
    return <div data-homora="capacity-empty" />;
  }
  return (
    <SummaryCard title={t('summaryWidgets.capacity')}>
      {query.isPending && !query.data ? (
        <p role="status">{t('capacity.loading')}</p>
      ) : query.isError && !query.data ? (
        <p role="alert">{t('capacity.error')}</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('capacity.empty')}</p>
      ) : (
        <div className="flex flex-col gap-3">
          <CompactBreakdown
            title={t('capacity.breakdown')}
            items={items
              .filter((item) => item.last && item.last.total > 0)
              .map((item) => {
                const pctValue = (item.last!.used / item.last!.total) * 100;
                const metricLabel = t(
                  item.metric === 'cpu'
                    ? 'capacity.cpu'
                    : item.metric === 'memory'
                      ? 'capacity.memory'
                      : 'capacity.disk',
                );
                return {
                  id: String(item.id),
                  label: `${item.resourceName} · ${metricLabel}`,
                  value: pctValue,
                  displayValue: `${new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 1 }).format(pctValue)}%`,
                  tone:
                    item.severity === 'critical'
                      ? 'destructive'
                      : item.severity === 'attention'
                        ? 'warning'
                        : 'primary',
                };
              })}
          />
          <ul className="flex flex-col gap-3">
            {items.map((item) => (
              <CapacityRow key={item.id} item={item} error={query.isError} />
            ))}
          </ul>
        </div>
      )}
      {query.isError && query.data && (
        <p role="status" className="text-sm text-muted-foreground">
          {t('capacity.refreshError')}
        </p>
      )}
      <Button
        type="button"
        variant="link"
        size="sm"
        className="h-auto p-0 pointer-coarse:min-h-11"
        onClick={onManage}
      >
        {t('capacity.manage')}
      </Button>
    </SummaryCard>
  );
}
