import { UPTIME_RANGES } from '@homora/shared';
import { Skeleton } from '@homora/ui/skeleton';
import { ToggleGroup, ToggleGroupItem } from '@homora/ui/toggle-group';
import { t } from '@/i18n';
import { Panel, Legend, Swatch } from '@/features/monitoring/detail-parts';
import { LatencyRangeChart } from '@/features/monitoring/latency-range-chart';
import { ms } from '@/features/monitoring/detail-format';

import { MIN_CHART_POINTS, type ServiceDetailView } from './service-detail-model';

/** What each line and band of the latency chart means. */
function LatencyLegend({ limit }: { limit: number | null | undefined }) {
  return (
    <Legend>
      <span>
        <Swatch className="bg-primary" />
        {t('detail.latency.p50')}
      </span>
      <span>
        <Swatch className="bg-info" />
        {t('detail.latency.p95')}
      </span>
      {typeof limit === 'number' && (
        <span>
          <Swatch className="h-0.5 bg-warning" />
          {t('detail.latency.limit', { ms: limit })}
        </span>
      )}
      <span>
        <Swatch className="h-2.5 bg-destructive/50" />
        {t('detail.latency.incident')}
      </span>
    </Legend>
  );
}

/** The period the chart covers. */
function RangePicker({ screen }: { screen: ServiceDetailView }) {
  const { range, setRange } = screen;
  return (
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
  );
}

/** Latency over the chosen period. */
export function DetailLatency({ screen }: { screen: ServiceDetailView }) {
  const { range, now, detail, monitor, incidents, latencySeries, measured, hasLatency } = screen;
  return (
    <Panel
      title={t('detail.latency.title')}
      actions={
        <>
          <LatencyLegend limit={monitor?.degradedLatencyMs} />
          <RangePicker screen={screen} />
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
            <LatencyRangeChart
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
  );
}
