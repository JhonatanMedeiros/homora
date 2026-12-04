import { UPTIME_RANGES } from '@homora/shared';
import { ArrowLeft } from 'lucide-react';
import { ServiceIcon } from '@/components/service-icon';
import { StatusLight } from '@/components/status-light';
import { Badge } from '@homora/ui/badge';
import { Button } from '@homora/ui/button';
import { Skeleton } from '@homora/ui/skeleton';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { formatNumber, t } from '@/i18n';
import { deltaPoints } from '@/features/monitoring/detail-view';
import { hostOf } from '@/lib/services';
import { formatDuration } from '@/lib/failure-text';
import { Panel, Kpi, LatencyChart, Legend, Swatch } from '@/features/monitoring/detail-parts';
import { DAY, pct, ms, deltaNote } from '@/features/monitoring/detail-format';

import { MIN_CHART_POINTS, SPAN, type ServiceDetailView } from './service-detail-model';

/** The breadcrumb and the heading: name, check, state and the actions. */
export function DetailHeading({ screen }: { screen: ServiceDetailView }) {
  const { service, setScheduling, setReporting, monitor, view, state, navigate } = screen;
  return (
    <>
      <nav
        aria-label={t('detail.breadcrumb')}
        className="flex flex-wrap items-center gap-1.5 text-[0.8125rem] text-muted-foreground"
      >
        <a
          href="/services"
          onClick={(event) => {
            event.preventDefault();
            navigate('/services');
          }}
          className="inline-flex items-center gap-1 text-accent-text hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="size-3.5" />
          {t('detail.back')}
        </a>
        <span aria-hidden="true">/</span>
        <span>{service.category}</span>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{service.name}</span>
      </nav>

      <header className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <span className="grid size-13 shrink-0 place-items-center rounded-xl bg-muted text-xl font-semibold text-accent-text [&_img]:size-7 [&_svg]:size-6">
          <ServiceIcon icon={service.icon} name={service.name} />
        </span>
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-2 text-3xl leading-tight font-semibold tracking-tight">
            <span className="min-w-0 break-words">{service.name}</span>
            <Badge variant="outline" className="font-mono text-[0.65rem] uppercase">
              {service.checkType ?? 'http'}
            </Badge>
          </h1>
          <p className="font-mono text-sm break-all text-muted-foreground">
            {t('detail.meta', { host: hostOf(service.url), seconds: service.checkInterval ?? 60 })}
            {monitor && monitor.failureThreshold > 1 && (
              <> · {t('detail.meta.failures', { count: monitor.failureThreshold })}</>
            )}
          </p>
        </div>
        <StatusLight state={state} blocked={view.blocked} label={view.label} />
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          <Button
            variant="outline"
            aria-label={t('incident.report.actionFor', { name: service.name })}
            onClick={() => setReporting(true)}
          >
            {t('incident.report.action')}
          </Button>
          <Button variant="outline" onClick={() => setScheduling(true)}>
            {t('maint.schedule')}
          </Button>
        </div>
      </header>
    </>
  );
}

/** The availability, latency and incident figures of each period. */
export function DetailFigures({ screen }: { screen: ServiceDetailView }) {
  const { detail, incidents, recentIncidents, mttr, measuredFor, clean, target, kpis, uptime90 } =
    screen;
  return (
    <>
      <dl
        aria-label={t('detail.kpi.label')}
        className="m-0 grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-3"
      >
        {kpis.map(({ range: key, context }) => {
          const summary = detail.uptime[key];
          const value = summary?.uptimePct ?? null;
          // A period with a comparison has older checks than itself, so it is not short.
          const short =
            value !== null &&
            typeof summary?.previousUptimePct !== 'number' &&
            measuredFor !== null &&
            measuredFor < SPAN[key] * 0.9;
          const note: ReturnType<typeof deltaNote> = short
            ? {
                text: t('detail.kpi.measured', { duration: formatDuration(measuredFor) }),
                tone: undefined,
              }
            : deltaNote(deltaPoints(value, summary?.previousUptimePct), context);
          return (
            <Kpi
              key={key}
              label={t('detail.kpi.uptime', { range: t(`uptime.range.${key}`) })}
              value={summary ? (value === null ? t('uptime.none') : `${pct(value)}%`) : '…'}
              note={note.text ?? ' '}
              tone={
                note.tone ?? (value !== null && key === '24h' && value < 99 ? 'down' : undefined)
              }
            />
          );
        })}
        <Kpi
          label={t('detail.kpi.uptime', { range: '90 d' })}
          value={
            detail.insights ? (uptime90 === null ? t('uptime.none') : `${pct(uptime90)}%`) : '…'
          }
          note={
            uptime90 !== null && measuredFor !== null && measuredFor < 90 * DAY * 0.9
              ? t('detail.kpi.measured', { duration: formatDuration(measuredFor) })
              : typeof target === 'number'
                ? t('detail.kpi.target', { pct: formatNumber(target) })
                : ' '
          }
        />
        <Kpi
          label={t('detail.kpi.mttr')}
          value={incidents ? (mttr === null ? t('uptime.none') : formatDuration(mttr)) : '…'}
          note={
            incidents
              ? mttr === null
                ? t('detail.kpi.mttrNone')
                : recentIncidents.length === 1
                  ? t('detail.kpi.incidents.one')
                  : t('detail.kpi.incidents.other', { count: recentIncidents.length })
              : ' '
          }
        />
        <Kpi
          label={t('detail.kpi.longest')}
          value={clean ? formatDuration(clean.longest) : '…'}
          note={clean ? t('detail.kpi.current', { duration: formatDuration(clean.current) }) : ' '}
        />
      </dl>
    </>
  );
}

/** Latency over the chosen period. */
export function DetailLatency({ screen }: { screen: ServiceDetailView }) {
  const { range, setRange, now, detail, monitor, incidents, latencySeries, measured, hasLatency } =
    screen;
  return (
    <>
      <Panel
        title={t('detail.latency.title')}
        actions={
          <>
            <Legend>
              <span>
                <Swatch className="bg-primary" />
                {t('detail.latency.p50')}
              </span>
              <span>
                <Swatch className="bg-info" />
                {t('detail.latency.p95')}
              </span>
              {typeof monitor?.degradedLatencyMs === 'number' && (
                <span>
                  <Swatch className="h-0.5 bg-warning" />
                  {t('detail.latency.limit', { ms: monitor.degradedLatencyMs })}
                </span>
              )}
              <span>
                <Swatch className="h-2.5 bg-destructive/50" />
                {t('detail.latency.incident')}
              </span>
            </Legend>
            <ToggleGroup
              type="single"
              variant="outline"
              size="sm"
              value={range}
              onValueChange={(value) => {
                const next = UPTIME_RANGES.find((item) => item === value);
                if (next) setRange(next);
              }}
              aria-label={t('uptime.range')}
              className="ml-auto"
            >
              {UPTIME_RANGES.map((item) => (
                <ToggleGroupItem key={item} value={item} className="px-3.5 pointer-coarse:h-11">
                  {t(`uptime.range.${item}`)}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </>
        }
      >
        {!latencySeries && !detail.latencyFailed && <Skeleton className="h-60 w-full" />}
        {detail.latencyFailed && !latencySeries && (
          <p className="text-muted-foreground">{t('detail.loadError')}</p>
        )}
        {latencySeries && !hasLatency && (
          <p className="text-muted-foreground">{t('detail.latency.none')}</p>
        )}
        {latencySeries && hasLatency && (
          <>
            {measured < MIN_CHART_POINTS ? (
              <p className="text-muted-foreground">{t('detail.latency.collecting')}</p>
            ) : (
              <LatencyChart
                series={latencySeries}
                incidents={incidents ?? []}
                limit={monitor?.degradedLatencyMs ?? null}
                now={now}
                range={range}
              />
            )}
            <p className="font-mono text-xs text-muted-foreground">
              {t('detail.latency.summary', {
                p50: ms(latencySeries.p50),
                p95: ms(latencySeries.p95),
                max: ms(latencySeries.max),
              })}
            </p>
          </>
        )}
      </Panel>
    </>
  );
}
