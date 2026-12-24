import { Link } from 'react-router';
import { widgetSources, type ResponseOf } from '@homora/contracts';
import type { ConnectivityReference } from '@homora/widgets';
import { Button } from '@homora/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@homora/ui/card';
import { cn } from '@homora/ui/lib/utils';
import { LoadingRegion } from '@/components/skeletons';
import { useApiQuery } from '@/lib/server-state';
import { formatDateTime, t } from '@/i18n';
import { Skeleton } from '@homora/ui/skeleton';

const dot: Partial<Record<ConnectivityReference['state'], string>> = {
  ok: 'bg-success',
  degraded: 'bg-warning',
  down: 'bg-destructive',
  maintenance: 'bg-info',
};
const hollow = 'ring-[1.5px] ring-muted-foreground ring-inset';

function Reference({ item }: { item: ConnectivityReference }) {
  const state = t(`network.state.${item.state}`);
  const facts = [
    item.lastAttempt === null
      ? t('network.never')
      : t('network.checked', { time: formatDateTime(item.lastAttempt) }),
    item.latencyMs === null ? null : t('network.latency', { latency: item.latencyMs }),
    item.uptimePct === null
      ? t('network.uptimeMissing', { measured: item.measuredChecks })
      : t('network.uptime', { percent: item.uptimePct, measured: item.measuredChecks }),
    item.unknownChecks > 0 ? t('network.unknownExcluded', { count: item.unknownChecks }) : null,
  ];
  return (
    <li className="flex min-w-0 flex-col gap-1 border-b pb-3 last:border-0 last:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="min-w-0 font-medium break-words">{item.name}</span>
        <span className="inline-flex items-center gap-1.5 text-sm">
          <span
            aria-hidden="true"
            className={cn('size-2 rounded-full', item.stale ? hollow : (dot[item.state] ?? hollow))}
          />
          {item.stale ? `${state} · ${t('network.state.stale')}` : state}
        </span>
      </div>
      <p className="text-xs text-muted-foreground">{facts.filter(Boolean).join(' · ')}</p>
    </li>
  );
}

function ReferenceGroups({
  data,
}: {
  data: ResponseOf<typeof widgetSources.monitoring.connectivity>;
}) {
  if (data.items.length === 0)
    return (
      <div className="flex flex-col items-start gap-2">
        <p className="font-medium">{t('network.references.empty')}</p>
        <p className="text-sm text-muted-foreground">{t('network.references.emptyHint')}</p>
        <Button asChild variant="outline" className="pointer-coarse:h-11">
          <Link to="/manage/probes">{t('network.references.openProbes')}</Link>
        </Button>
      </div>
    );
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        {(['public', 'private'] as const).map((kind) => {
          const items = data.items.filter((item) => item.kind === kind);
          return (
            <div key={kind} className="flex min-w-0 flex-col gap-2">
              <h3 className="text-sm font-medium text-muted-foreground">
                {t(`network.references.${kind}`)}
              </h3>
              {items.length === 0 ? (
                <p className="text-sm">{t('network.references.noneOfKind')}</p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {items.map((item) => (
                    <Reference key={item.id} item={item} />
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
      {data.total > data.items.length && (
        <p className="text-xs text-muted-foreground">
          {t('network.references.more', { shown: data.items.length, total: data.total })}
        </p>
      )}
    </>
  );
}

/** The probes marked as references, grouped by whether the address they dial is local. */
export function NetworkReferences() {
  const { data, isError } = useApiQuery(widgetSources.monitoring.connectivity, undefined, {
    refetchInterval: 60_000,
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {t('network.references')}
        </CardTitle>
        <CardDescription>{t('network.references.hint')}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {isError && <p role="alert">{t('network.references.failed')}</p>}
        {data ? <ReferenceGroups data={data} /> : null}
        {!data && !isError && (
          <LoadingRegion label={t('common.loading')}>
            <Skeleton className="h-16 w-full" />
          </LoadingRegion>
        )}
      </CardContent>
    </Card>
  );
}
