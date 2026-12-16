import { CircleCheck, CircleHelp, TriangleAlert } from 'lucide-react';
import type { PublicState, PublicStatus } from './public-status-model';
import { StatusLight } from '@/components/status-light';
import { formatAgo, formatShortDateTime, t } from '@/i18n';
import { formatDuration } from '@/lib/failure-text';
import type { Availability } from '@/lib/services';
import { Badge } from '@homora/ui/badge';
import { cn } from '@homora/ui/lib/utils';

const availability: Record<PublicState, Availability> = {
  up: 'available',
  down: 'unavailable',
  unknown: 'unknown',
};
const barClass: Record<PublicState, string> = {
  up: 'bg-success',
  down: 'bg-destructive',
  unknown: 'bg-muted',
};
const barText = {
  up: 'publicStatus.barUp',
  down: 'publicStatus.barDown',
  unknown: 'publicStatus.barUnknown',
} as const;

/** Each bar is a bucket counted back from now. The series slides; it does not reorder. */
function barsFromNow(bars: readonly PublicState[]) {
  return bars.map((bar, position) => ({ bar, fromNow: bars.length - position }));
}

export function UptimeBars({
  bars,
  label = t('publicStatus.barsLabel'),
  className,
}: {
  bars: PublicState[];
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="img"
      aria-label={label}
      className={cn(
        'flex items-stretch',
        bars.length > 30 ? 'gap-px' : 'gap-0.5',
        className ?? 'h-5',
      )}
    >
      {barsFromNow(bars).map(({ bar, fromNow }) => (
        <span
          key={fromNow}
          title={t(barText[bar])}
          className={cn('min-w-0 flex-1 rounded-[2px]', barClass[bar])}
        />
      ))}
    </div>
  );
}

/** Read-only content shared by the public page and the administrator's preview. */
export function PublicStatusView({ data }: { data: PublicStatus }) {
  const categories = [...new Set(data.services.map((service) => service.category))];
  const blind = data.monitoring === 'unavailable';
  const summary = blind
    ? 'publicStatus.monitoringDown'
    : data.services.some((s) => s.status === 'down')
      ? 'publicStatus.someDown'
      : data.services.some((s) => s.status === 'unknown')
        ? 'publicStatus.someUnknown'
        : 'publicStatus.allUp';
  const maintenance = data.maintenance ?? [];
  const incidents = data.incidents ?? [];
  const upCount = data.services.filter((service) => service.status === 'up').length;
  const tone = blind
    ? 'warn'
    : data.services.some((s) => s.status === 'down')
      ? 'down'
      : data.services.some((s) => s.status === 'unknown')
        ? 'warn'
        : 'ok';
  return (
    <div className="flex flex-col gap-8">
      <div
        role="status"
        className={cn(
          'flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3.5',
          tone === 'ok' && 'border-success/40 bg-success/10',
          tone === 'down' && 'border-destructive/40 bg-destructive/10',
          tone === 'warn' && 'border-warning/40 bg-warning/10',
        )}
      >
        <div className="flex flex-col gap-1">
          <p className="flex items-center gap-2 text-lg font-medium">
            {blind ? (
              <CircleHelp aria-hidden="true" className="size-5 text-warning" />
            ) : tone === 'ok' ? (
              <CircleCheck aria-hidden="true" className="size-5 text-success" />
            ) : (
              <TriangleAlert
                aria-hidden="true"
                className={cn('size-5', tone === 'down' ? 'text-destructive' : 'text-warning')}
              />
            )}
            {t(summary)}
          </p>
          {blind && (
            <p className="max-w-[65ch] text-sm text-muted-foreground">
              {t('publicStatus.monitoringDown.detail')}
            </p>
          )}
        </div>
        {data.services.length > 0 && !blind && (
          <Badge variant="outline" className="bg-card font-mono text-xs tabular-nums">
            {t('publicStatus.operationalCount', { up: upCount, total: data.services.length })}
          </Badge>
        )}
      </div>
      {maintenance.length > 0 && (
        <section
          aria-label={t(
            maintenance.some((m) => m.active)
              ? 'publicStatus.maint.now'
              : 'publicStatus.maint.next',
          )}
          className="flex flex-col gap-1.5 rounded-lg border border-info/40 bg-info/10 px-4 py-3 text-sm"
        >
          <h2 className="font-medium text-info">
            {t(
              maintenance.some((m) => m.active)
                ? 'publicStatus.maint.now'
                : 'publicStatus.maint.next',
            )}
          </h2>
          <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
            {maintenance.map((item) => (
              <li key={`${item.name}/${item.startsAt}`}>
                {t('publicStatus.maint.item', {
                  name: item.name,
                  start: formatShortDateTime(item.startsAt),
                  end: formatShortDateTime(item.endsAt),
                })}
              </li>
            ))}
          </ul>
        </section>
      )}
      {categories.map((category) => (
        <section key={category} aria-label={category} className="flex flex-col gap-3">
          <h2 className="font-label text-sm tracking-wide text-muted-foreground uppercase">
            {category}
          </h2>
          <ul className="flex flex-col divide-y divide-border rounded-lg border">
            {data.services
              .filter((service) => service.category === category)
              .map((service) => (
                <li key={`${category}/${service.name}`} className="flex flex-col gap-2 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                    <StatusLight state={availability[service.status]} className="text-base" />
                    <span className="min-w-32 flex-1 font-medium break-words">{service.name}</span>
                    <span className="text-sm text-muted-foreground">
                      {service.checkedAt
                        ? t('publicStatus.checked', { ago: formatAgo(service.checkedAt) })
                        : t('publicStatus.neverChecked')}
                    </span>
                  </div>
                  {service.days && (
                    <>
                      <UptimeBars
                        bars={service.days}
                        label={t('publicStatus.daysLabel')}
                        className="h-8"
                      />
                      <div className="flex justify-between gap-3 text-xs text-muted-foreground">
                        <span>{t('publicStatus.days90')}</span>
                        {typeof service.uptime90 === 'number' && (
                          <span className="font-mono tabular-nums">
                            {t('publicStatus.uptime90', { value: service.uptime90 })}
                          </span>
                        )}
                      </div>
                    </>
                  )}
                  <UptimeBars bars={service.bars} className={service.days ? 'h-3' : 'h-5'} />
                  {service.uptime !== null && (
                    <p className="text-xs text-muted-foreground">
                      {t('publicStatus.uptime', { value: service.uptime })}
                    </p>
                  )}
                </li>
              ))}
          </ul>
        </section>
      ))}
      {data.incidents && (
        <section aria-label={t('publicStatus.incidents')} className="flex flex-col gap-3">
          <h2 className="font-label text-sm tracking-wide text-muted-foreground uppercase">
            {t('publicStatus.incidents')}
          </h2>
          {incidents.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('publicStatus.incidents.none')}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border rounded-lg border text-sm">
              {incidents.map((item) => (
                <li key={`${item.name}/${item.startedAt}`} className="flex flex-col gap-2 p-3">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <StatusLight
                      state={item.endedAt ? 'available' : 'unavailable'}
                      label={t(
                        item.endedAt
                          ? 'publicStatus.incidents.resolved'
                          : 'publicStatus.incidents.ongoing',
                      )}
                      className="text-base"
                    />
                    <span className="min-w-0 flex-1 basis-40">
                      {item.endedAt
                        ? t('publicStatus.incidents.closed', {
                            name: item.name,
                            start: formatShortDateTime(item.startedAt),
                            duration: formatDuration(
                              Date.parse(item.endedAt) - Date.parse(item.startedAt),
                            ),
                          })
                        : t('publicStatus.incidents.open', {
                            name: item.name,
                            start: formatShortDateTime(item.startedAt),
                          })}
                    </span>
                    {item.reported && <Badge variant="outline">{t('incident.reported')}</Badge>}
                  </div>
                  {item.updates && item.updates.length > 0 && (
                    <ol
                      aria-label={t('incident.public.updates')}
                      className="flex flex-col gap-2 border-l-2 border-border pl-3 sm:ml-7"
                    >
                      {item.updates.map((update) => (
                        <li key={`${update.at}/${update.phase}`} className="flex flex-col gap-0.5">
                          <span className="flex flex-wrap items-baseline gap-x-2 text-muted-foreground">
                            <span className="font-medium text-foreground">
                              {t(`incident.phase.${update.phase}`)}
                            </span>
                            <time dateTime={update.at}>{formatShortDateTime(update.at)}</time>
                          </span>
                          <p className="break-words whitespace-pre-wrap">{update.message}</p>
                        </li>
                      ))}
                    </ol>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
