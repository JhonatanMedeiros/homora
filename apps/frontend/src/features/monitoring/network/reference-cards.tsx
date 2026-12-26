/** One card for each connectivity reference: what it answers now and its checks of the day. */
import { useId } from 'react';
import { widgetSources } from '@homora/contracts';
import type { ConnectivityReference } from '@homora/widgets';
import { cn } from '@homora/ui/lib/utils';
import { LoadErrorAlert } from '@/components/load-error-alert';
import { SectionSkeleton } from '@/components/skeletons';
import { useApiQuery } from '@/lib/server-state';
import { formatDateTime, formatNumber, formatTime, t } from '@/i18n';
import { NoReferences } from './network-references';
import { referenceDot } from './reference-dot';
import { ReferenceHistory } from './reference-history';

function Card({ item, now }: { item: ConnectivityReference; now: number }) {
  const id = useId();
  const state = t(`network.state.${item.state}`);
  const facts = [
    t(`network.reference.${item.kind}`),
    item.stale ? `${state} · ${t('network.state.stale')}` : state,
    item.lastAttempt === null
      ? t('network.never')
      : t('network.checked', {
          time:
            now - item.lastAttempt < 86_400_000
              ? formatTime(item.lastAttempt)
              : formatDateTime(item.lastAttempt),
        }),
  ];
  return (
    <li aria-labelledby={id} className="flex min-w-0 flex-col gap-2 rounded-xl border bg-card p-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 id={id} className="m-0 flex min-w-0 items-center gap-2 font-medium">
          <span
            aria-hidden="true"
            className={cn('size-2 shrink-0 rounded-full', referenceDot(item))}
          />
          <span className="break-words">{item.name}</span>
        </h3>
        {/* An old answer's time is not how fast it answers now. */}
        {item.latencyMs === null || item.stale ? null : (
          <span className="shrink-0 font-mono text-sm tabular-nums">{item.latencyMs} ms</span>
        )}
      </div>
      <p className="m-0 text-xs break-words text-muted-foreground">{facts.join(' · ')}</p>
      <ReferenceHistory item={item} />
      <p className="m-0 text-xs text-muted-foreground">
        {[
          item.uptimePct === null
            ? t('network.uptimeMissing', { measured: item.measuredChecks })
            : t('network.uptime', {
                percent: formatNumber(item.uptimePct),
                measured: item.measuredChecks,
              }),
          item.unknownChecks > 0
            ? t('network.unknownExcluded', { count: item.unknownChecks })
            : null,
        ]
          .filter(Boolean)
          .join(' · ')}
      </p>
    </li>
  );
}

const LEGEND = [
  ['bg-success/85', 'network.history.up'],
  ['bg-destructive', 'network.history.down'],
  [
    'bg-[linear-gradient(to_bottom,var(--destructive)_50%,var(--success)_50%)]',
    'network.history.partial',
  ],
  ['bg-border', 'network.history.none'],
] as const;

export function ReferenceCards() {
  const { data, isError, refetch } = useApiQuery(widgetSources.monitoring.connectivity, undefined, {
    refetchInterval: 60_000,
  });
  if (!data)
    return isError ? (
      <LoadErrorAlert message={t('network.references.failed')} onRetry={() => void refetch()} />
    ) : (
      <SectionSkeleton label={t('common.loading')} />
    );
  // External first: it is what the tab is named after.
  const items = [...data.items].sort(
    (a, b) => Number(a.kind === 'private') - Number(b.kind === 'private'),
  );
  return (
    <section aria-label={t('network.references')} className="flex min-w-0 flex-col gap-3">
      {isError ? (
        <p role="alert" className="text-sm">
          {t('network.references.failed')}
        </p>
      ) : null}
      {items.length === 0 ? (
        <div className="rounded-xl border bg-card p-4">
          <NoReferences />
        </div>
      ) : (
        <>
          <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <Card key={item.id} item={item} now={data.generatedAt} />
            ))}
          </ul>
          <ul
            aria-label={t('network.history.legend')}
            className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-xs text-muted-foreground"
          >
            {LEGEND.map(([color, label]) => (
              <li key={label} className="flex items-center gap-1.5">
                <span aria-hidden="true" className={cn('size-2.5 rounded-xs', color)} />
                {t(label)}
              </li>
            ))}
          </ul>
        </>
      )}
      {data.total > data.items.length ? (
        <p className="text-xs text-muted-foreground">
          {t('network.references.more', { shown: data.items.length, total: data.total })}
        </p>
      ) : null}
      <p className="m-0 rounded-xl border border-dashed p-3 text-sm text-muted-foreground">
        {t('network.references.hint')}
      </p>
    </section>
  );
}
