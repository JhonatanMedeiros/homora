import type { Maintenance, MonitorSettings, StatusOverview } from '@homora/shared';
import { CalendarClock, CircleCheck, CircleHelp } from 'lucide-react';
import type { ReactNode } from 'react';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@homora/ui/card';
import { cn } from '@homora/ui/lib/utils';
import { pct } from '@/features/monitoring/availability-figures';
import type { Coverage } from '@/features/monitoring/status-summary';
import { ErrorBudget } from '@/features/monitoring/health-figures';
import type { ServiceStatus } from '@/lib/services';
import { formatDateTime, t } from '@/i18n';

/** A titled card of the summary; the title is the section's accessible name. */
export function SummaryCard({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col">
      <Card className="h-full gap-3">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>
              <h2 className="text-base">{title}</h2>
            </CardTitle>
            {action}
          </div>
          {description && <CardDescription className="text-xs">{description}</CardDescription>}
        </CardHeader>
        <CardContent className="flex flex-col gap-2">{children}</CardContent>
      </Card>
    </section>
  );
}

/**
 * "Nothing to do", said calmly; or what is not known. Only a fully measured list says so without
 * reservation. `latest` is when the newest check was made, shown only in that case.
 */
export function NothingToDo({ coverage, latest }: { coverage: Coverage; latest?: number }) {
  const certain = coverage.kind === 'full';
  const Icon = certain ? CircleCheck : CircleHelp;
  const title =
    coverage.kind === 'full'
      ? 'homeview.attention.none'
      : coverage.kind === 'partial'
        ? 'homeview.attention.noOutage'
        : 'homeview.attention.uncertain';
  return (
    <p
      className={cn(
        'flex items-start gap-2.5 text-sm',
        certain && 'rounded-lg border border-success/25 bg-card px-4 py-3',
      )}
    >
      <Icon
        aria-hidden="true"
        className={cn('mt-0.5 size-4 shrink-0', certain ? 'text-success' : 'text-warning')}
      />
      <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="font-medium">{t(title)}</span>
        {certain &&
          (latest ? (
            <time
              className="text-xs text-muted-foreground"
              dateTime={new Date(latest).toISOString()}
            >
              {t('homeview.attention.latest', { time: formatDateTime(latest) })}
            </time>
          ) : (
            <span className="text-xs text-muted-foreground">
              {t('homeview.attention.noneHint')}
            </span>
          ))}
        {coverage.kind === 'partial' && (
          <span className="text-xs text-muted-foreground">
            {t(
              coverage.unmeasured === 1
                ? 'homeview.attention.unmeasured.one'
                : 'homeview.attention.unmeasured.other',
              { count: coverage.unmeasured },
            )}
          </span>
        )}
      </span>
    </p>
  );
}

/** Services answering past their slow limit, one line each. */
export function SlowList({ lines }: { lines: string[] }) {
  return (
    <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
      {lines.map((line) => (
        <li key={line} className="flex items-center gap-2">
          <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-warning" />
          {line}
        </li>
      ))}
    </ul>
  );
}

export function AvailabilityCard({
  sla,
  hint = true,
}: {
  sla?: StatusOverview['sla'];
  hint?: boolean;
}) {
  return (
    <SummaryCard
      title={t('homeview.availability')}
      description={
        sla && hint ? t('homeview.availability.hint', { target: pct(sla.targetPct) }) : undefined
      }
    >
      {sla ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <ErrorBudget sla={sla} />
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{t('homeview.availability.unavailable')}</p>
      )}
    </SummaryCard>
  );
}

/** How many services the latency list shows. */
const LATENCY_ROWS = 6;

/** The latest latency of the slowest services, each against its own slow limit. */
export function LatencyCard({
  entries,
  statuses,
  settings,
  onSelect,
  hint = true,
}: {
  hint?: boolean;
  entries: { id: number; name: string }[];
  statuses: Record<number, ServiceStatus>;
  settings?: Record<number, MonitorSettings>;
  onSelect: (id: number) => void;
}) {
  const rows = entries
    .flatMap((entry) => {
      const status = statuses[entry.id];
      return status?.status === 'available' && typeof status.latencyMs === 'number'
        ? [
            {
              ...entry,
              latency: Math.round(status.latencyMs),
              limit: settings?.[entry.id]?.degradedLatencyMs ?? null,
            },
          ]
        : [];
    })
    .sort((a, b) => b.latency - a.latency)
    .slice(0, LATENCY_ROWS);
  const scale = Math.max(1, ...rows.map((row) => Math.max(row.latency, row.limit ?? 0)));
  return (
    <SummaryCard
      title={t('homeview.latency')}
      description={hint && rows.length > 0 ? t('homeview.latency.hint') : undefined}
    >
      {rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('homeview.latency.none')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {rows.map((row) => {
            const slow = row.limit !== null && row.latency > row.limit;
            return (
              <li key={row.id}>
                <Button
                  variant="ghost"
                  type="button"
                  onClick={() => onSelect(row.id)}
                  aria-label={
                    row.limit === null
                      ? t('homeview.latency.row', { name: row.name, latency: row.latency })
                      : t('homeview.latency.limit', {
                          name: row.name,
                          latency: row.latency,
                          limit: row.limit,
                        })
                  }
                  className="h-auto p-0 whitespace-normal font-normal grid min-h-8 w-full grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_4.5rem] items-center gap-3 rounded-md px-1 text-left text-sm outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11"
                >
                  <span className="truncate">{row.name}</span>
                  <span className="relative h-2 rounded-full bg-muted">
                    <span
                      className={cn(
                        'motion-bar-fill absolute inset-y-0 left-0 rounded-full',
                        slow ? 'bg-warning' : 'bg-link-teal',
                      )}
                      style={{ width: `${(row.latency / scale) * 100}%` }}
                    />
                    {row.limit !== null && (
                      <span
                        className="absolute -inset-y-1 w-0.5 -translate-x-1/2 bg-foreground/60"
                        style={{ left: `${(row.limit / scale) * 100}%` }}
                      />
                    )}
                  </span>
                  <span
                    className={cn(
                      'text-right font-mono text-xs tabular-nums',
                      slow && 'font-medium text-warning',
                    )}
                  >
                    {row.latency} ms
                  </span>
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </SummaryCard>
  );
}

/** How many windows the summary lists before pointing at the Maintenance view. */
const WINDOWS_SHOWN = 3;

export function UpcomingMaintenance({
  windows,
  now,
  nameOf,
  onAll,
  notes = true,
}: {
  notes?: boolean;
  windows: Maintenance[];
  now: number;
  nameOf: (serviceId: number) => string;
  onAll: () => void;
}) {
  const ahead = windows.filter((item) => item.endsAt > now).slice(0, WINDOWS_SHOWN);
  return (
    <SummaryCard
      title={t('homeview.maintenance')}
      action={
        <Button
          type="button"
          variant="link"
          size="sm"
          className="h-auto p-0 pointer-coarse:min-h-11"
          onClick={onAll}
        >
          {t('homeview.maintenance.all')}
        </Button>
      }
    >
      {ahead.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('homeview.maintenance.none')}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {ahead.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <CalendarClock aria-hidden="true" className="size-4 shrink-0 text-info" />
              <span className="font-medium">{nameOf(item.serviceId)}</span>
              <Badge
                variant="outline"
                className={cn(
                  'shrink whitespace-normal',
                  item.startsAt <= now && 'border-info/50 bg-info/10 text-info',
                )}
              >
                {item.startsAt <= now
                  ? t('maint.active', { time: formatDateTime(item.endsAt) })
                  : t('maint.range', {
                      start: formatDateTime(item.startsAt),
                      end: formatDateTime(item.endsAt),
                    })}
              </Badge>
              {notes && item.note && (
                <span className="min-w-0 break-words text-muted-foreground">{item.note}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </SummaryCard>
  );
}
