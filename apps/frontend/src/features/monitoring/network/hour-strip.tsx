/** The last 24 hours of the public references, one mark an hour. */
import { useId } from 'react';
import { services, widgetSources } from '@homora/contracts';
import { Skeleton } from '@homora/ui/skeleton';
import { cn } from '@homora/ui/lib/utils';
import { LoadingRegion } from '@/components/skeletons';
import { useApiQuery } from '@/lib/server-state';
import { formatHours, hourText, t } from '@/i18n';
import { hoursOf, type Hour } from './hours';

/** A shape as well as a color: solid answered, "!" in part, "×" did not, hollow was not measured. */
const MARKS = {
  up: ['bg-success', ''],
  partial: ['bg-warning text-background', '!'],
  down: ['bg-destructive text-background', '×'],
  unknown: ['border border-dashed border-muted-foreground', ''],
} as const;

function summaryOf(hours: readonly Hour[]) {
  const count = (status: Hour['status']) => hours.filter((hour) => hour.status === status).length;
  const down = count('down');
  const partial = count('partial');
  const unknown = count('unknown');
  if (unknown === hours.length) return t('network.hours.nothing');
  return [
    down > 0 ? t('network.hours.down', { count: down }) : '',
    partial > 0 ? t('network.hours.partial', { count: partial }) : '',
    down === 0 && partial === 0 ? t('network.hours.ok') : '',
    unknown > 0 ? t('network.hours.unknown', { count: unknown }) : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

export function HourStrip() {
  const id = useId();
  // The same reading as the state above; it says which services are public references.
  const references = useApiQuery(widgetSources.monitoring.connectivity, undefined, {
    refetchInterval: 60_000,
  });
  const ids = (references.data?.items ?? [])
    .filter((item) => item.kind === 'public')
    .map((item) => item.id);
  const history = useApiQuery(
    services.uptime,
    { query: { range: '24h' } },
    { enabled: ids.length > 0, refetchInterval: 60_000 },
  );
  // With no reference there is nothing to chart, which the state above already says.
  if (ids.length === 0) return null;
  const summaries = ids.flatMap((found) => history.data?.[found] ?? []);
  const hours = hoursOf(summaries);
  const times = formatHours(hours.map((hour) => Date.parse(hour.start)));
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs">
        <h3 id={id} className="m-0 text-xs font-medium">
          {t('network.hours.title')}
        </h3>
        {history.data ? <p className="m-0 text-muted-foreground">{summaryOf(hours)}</p> : null}
      </div>
      {history.data ? (
        <ol className="m-0 grid list-none grid-cols-24 gap-0.5 p-0">
          {hours.map(({ start, status }, index) => {
            const [look, mark] = MARKS[status];
            const label = t(`network.hours.at.${status}`, { time: hourText(times[index]!) });
            return (
              <li
                key={start}
                data-status={status}
                title={label}
                className={cn(
                  'grid h-5 place-items-center rounded-sm text-[0.625rem] leading-none',
                  look,
                )}
              >
                <span aria-hidden="true">{mark}</span>
                <span className="sr-only">{label}</span>
              </li>
            );
          })}
        </ol>
      ) : history.isError ? null : (
        <LoadingRegion label={t('common.loading')}>
          <Skeleton className="h-5 w-full" />
        </LoadingRegion>
      )}
      {history.isError ? (
        <p role="alert" className="text-xs">
          {t(history.data ? 'network.history.stale' : 'network.history.failed')}
        </p>
      ) : null}
    </section>
  );
}
