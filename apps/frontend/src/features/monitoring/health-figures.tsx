import { CERT_WARNING_DAYS, type StatusOverview, type UptimeRange } from '@homora/shared';
import type { ReactNode } from 'react';
import { Progress } from '@homora/ui/progress';
import { cn } from '@homora/ui/lib/utils';
import { AnimatedNumber } from '@/components/animated-number';
import { formatDuration } from '@/lib/failure-text';
import { getLocale, t } from '@/i18n';
import { pct } from './availability-figures';

const showAll = () => true;

function Stat({
  label,
  value,
  delta,
  note,
}: {
  label: string;
  value: ReactNode;
  delta?: ReactNode;
  note: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 px-3.5 py-2.5">
      <dt className="text-xs leading-snug text-muted-foreground">{label}</dt>
      <dd className="m-0 flex flex-wrap items-baseline gap-1.5 text-lg leading-tight font-semibold tracking-tight tabular-nums">
        <span>{value}</span>
        {delta}
      </dd>
      {/* The note repeats what the number says; it only earns its height on wide screens. */}
      <dd className="m-0 hidden text-xs text-muted-foreground lg:block">{note}</dd>
    </div>
  );
}

function formatPp(value: number) {
  return new Intl.NumberFormat(getLocale(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(value));
}

function IncidentDeltaBadge({ delta }: { delta: number }) {
  if (delta === 0) {
    return (
      <span className="font-mono text-xs font-medium text-muted-foreground tabular-nums">
        {t('banner.changeSummary.deltaSame')}
      </span>
    );
  }
  const better = delta < 0;
  return (
    <span
      className={cn(
        'font-mono text-xs font-medium tabular-nums',
        better ? 'text-success' : 'text-destructive',
      )}
    >
      {better
        ? t('banner.changeSummary.deltaFewer', { count: -delta })
        : t('banner.changeSummary.deltaMore', { count: delta })}
    </span>
  );
}

/** Soonest certificate expiry; says which one when it is close or already past. */
function CertStat({ certs }: { certs: { name: string; days: number }[] }) {
  const soonest = certs.reduce((a, b) => (b.days < a.days ? b : a));
  const warn = soonest.days <= CERT_WARNING_DAYS;
  return (
    <Stat
      label={t('banner.stat.certs')}
      value={
        <span className={cn(warn && (soonest.days < 0 ? 'text-destructive' : 'text-warning'))}>
          {soonest.days < 0 ? t('uptime.none') : t('duration.d', { n: soonest.days })}
        </span>
      }
      note={
        soonest.days < 0
          ? t('banner.certs.expired', { name: soonest.name })
          : warn
            ? t('banner.certs.soon', { name: soonest.name, days: soonest.days })
            : certs.length === 1
              ? t('banner.certs.ok.one')
              : t('banner.certs.ok.other', { count: certs.length })
      }
    />
  );
}

/** Availability, incidents, recovery time and the soonest certificate, as a grid of figures. */
export function HealthFigures({
  average,
  monitored,
  range,
  overview,
  certs,
  className,
  shows = showAll,
}: {
  /** Mean availability over `range`; null while there is no history. */
  average: number | null;
  /** How many entries are being checked. */
  monitored: number;
  range: UptimeRange;
  overview?: StatusOverview;
  certs: { name: string; days: number }[];
  className?: string;
  /** Which figures to draw; all of them by default. */
  shows?: (field: string) => boolean;
}) {
  const delta = overview ? overview.incidents7d - overview.incidentsPrevious7d : 0;
  const incidentNote = overview
    ? overview.incidents7d === 0 && overview.incidentsPrevious7d === 0
      ? t('banner.incidents.none')
      : delta === 0
        ? t('banner.incidents.same')
        : delta < 0
          ? t('banner.incidents.fewer', { count: -delta })
          : t('banner.incidents.more', { count: delta })
    : '';
  return (
    <dl
      className={cn(
        'm-0 grid min-w-0 grid-cols-2 divide-y divide-border/60 overflow-hidden rounded-lg border bg-card sm:grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] sm:divide-x sm:divide-y-0',
        className,
      )}
    >
      {shows('availability') && (
        <Stat
          label={t('banner.stat.uptime', { range: t(`uptime.range.${range}`) })}
          value={
            average === null ? (
              t('uptime.none')
            ) : (
              <AnimatedNumber value={average} format={(n) => `${pct(n)}%`} />
            )
          }
          note={
            monitored === 1
              ? t('banner.stat.uptimeSub.one')
              : t('banner.stat.uptimeSub.other', { count: monitored })
          }
        />
      )}
      {overview && (
        <>
          {shows('incidents') && (
            <Stat
              label={t('banner.stat.incidents')}
              value={<AnimatedNumber value={overview.incidents7d} />}
              delta={
                overview.incidents7d > 0 || overview.incidentsPrevious7d > 0 ? (
                  <IncidentDeltaBadge delta={delta} />
                ) : undefined
              }
              note={incidentNote}
            />
          )}
          {shows('recovery') && (
            <Stat
              label={t('banner.stat.mttr')}
              value={overview.mttrMs === null ? t('uptime.none') : formatDuration(overview.mttrMs)}
              note={
                overview.mttrMs === null
                  ? t('banner.mttr.none')
                  : t('banner.mttr.longest', { duration: formatDuration(overview.longestCleanMs) })
              }
            />
          )}
        </>
      )}
      {shows('certificates') && certs.length > 0 && <CertStat certs={certs} />}
    </dl>
  );
}

/** The month against its availability target, with how much of the error budget is left. */
export function ErrorBudget({ sla }: { sla: StatusOverview['sla'] }) {
  const budget = sla.actualPct === null ? null : 100 - sla.targetPct;
  const left =
    sla.actualPct !== null && budget
      ? Math.max(0, Math.min(100, Math.round((1 - (100 - sla.actualPct) / budget) * 100)))
      : null;
  if (sla.actualPct === null || left === null)
    return <span className="text-muted-foreground">{t('banner.sla.none')}</span>;
  return (
    <>
      <Progress
        value={left}
        aria-label={t('banner.sla.budget', { pct: left })}
        className="h-2 min-w-40 flex-1"
      />
      <span className="font-mono tabular-nums">
        {t('banner.sla.reached', { pct: pct(sla.actualPct) })}
      </span>
      <span className="text-muted-foreground">
        {left > 0 ? t('banner.sla.budget', { pct: left }) : t('banner.sla.exhausted')}
      </span>
    </>
  );
}

/** What moved recently: one metric per row with an aligned colored trend delta. */
export function ChangeSummary({ overview }: { overview: StatusOverview }) {
  const incidentDelta = overview.incidents7d - overview.incidentsPrevious7d;
  const slaDiff =
    overview.sla.actualPct === null ? null : overview.sla.actualPct - overview.sla.targetPct;
  const slaDeltaText =
    slaDiff === null
      ? t('uptime.none')
      : Math.abs(slaDiff) < 0.005
        ? t('banner.changeSummary.onTarget')
        : slaDiff > 0
          ? t('banner.changeSummary.aboveTarget', { pp: formatPp(slaDiff) })
          : t('banner.changeSummary.belowTarget', { pp: formatPp(slaDiff) });

  return (
    <section
      aria-label={t('banner.changeSummary.title')}
      data-homora="change-summary"
      className="rounded-lg border bg-muted/25 px-3.5 py-2.5"
    >
      <p className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {t('banner.changeSummary.title')}
      </p>
      <ul className="m-0 flex list-none flex-col divide-y divide-border/60 p-0 text-xs">
        <li className="flex items-center justify-between gap-3 py-1.5 first:pt-0 last:pb-0">
          <span className="text-muted-foreground">{t('banner.changeSummary.incidents')}</span>
          <span className="flex items-center gap-2 font-mono tabular-nums">
            <span className="font-medium text-foreground">
              {overview.incidents7d} / {overview.incidentsPrevious7d}
            </span>
            <IncidentDeltaBadge delta={incidentDelta} />
          </span>
        </li>
        <li className="flex items-center justify-between gap-3 py-1.5 first:pt-0 last:pb-0">
          <span className="text-muted-foreground">{t('banner.changeSummary.availability')}</span>
          <span className="flex items-center gap-2 font-mono tabular-nums">
            <span className="font-medium text-foreground">
              {overview.sla.actualPct === null
                ? t('uptime.none')
                : `${pct(overview.sla.actualPct)}%`}
            </span>
            <span
              className={cn(
                'font-medium',
                slaDiff === null
                  ? 'text-muted-foreground'
                  : slaDiff >= 0
                    ? 'text-success'
                    : 'text-destructive',
              )}
            >
              {slaDeltaText}
            </span>
          </span>
        </li>
      </ul>
    </section>
  );
}
