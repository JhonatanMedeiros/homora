import { Link } from 'react-router';
import { StatusLight } from '@/components/status-light';
import { t } from '@/i18n/index';
import { labelOf, metricLabel, percent, stateOf, usageOf, type Series } from './capacity-state';

const fill = { critical: 'bg-destructive', attention: 'bg-warning', normal: 'bg-success' } as const;

function UsageBar({ item }: { item: Series }) {
  const usage = usageOf(item);
  const tone = item.freshness === 'fresh' && item.severity ? fill[item.severity] : null;
  return (
    <div aria-hidden="true" className="relative h-2 rounded-full bg-muted">
      {usage !== null && (
        <span
          className={`absolute inset-y-0 left-0 rounded-full ${tone ?? 'bg-muted-foreground'}`}
          style={{ width: `${Math.min(100, usage)}%` }}
        />
      )}
      {item.ruleEnabled && item.policy && (
        <>
          <span
            className="absolute -top-1 h-4 w-0.5 bg-warning"
            style={{ left: `${item.policy.attention}%` }}
          />
          <span
            className="absolute -top-1 h-4 w-0.5 bg-destructive"
            style={{ left: `${item.policy.critical}%` }}
          />
        </>
      )}
    </div>
  );
}

export function CapacityRow({ item, error }: { item: Series; error: boolean }) {
  return (
    <li className="border-t first:border-t-0">
      <Link
        to={`/manage/capacity/${item.id}`}
        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 p-4 outline-none hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_8rem_11rem]"
      >
        <span className="min-w-0">
          <strong className="block break-words">{item.resourceName}</strong>
          <span className="text-sm text-muted-foreground">{metricLabel(item.metric)}</span>
        </span>
        <span className="order-last col-span-2 flex flex-col gap-2 md:order-none md:col-span-1">
          <span className="font-mono text-sm tabular-nums">{percent(usageOf(item))}</span>
          <UsageBar item={item} />
        </span>
        <span className="hidden text-sm text-muted-foreground md:block">
          {item.ruleEnabled && item.policy
            ? t('capacitySettings.ruleSummary', {
                attention: String(item.policy.attention),
                critical: String(item.policy.critical),
              })
            : null}
        </span>
        <StatusLight state={stateOf(item, error)} label={labelOf(item, error)} />
      </Link>
    </li>
  );
}
