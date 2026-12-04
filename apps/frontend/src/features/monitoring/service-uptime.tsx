import { useId, useState } from 'react';
import {
  type MonitorSettings,
  type Service,
  type UptimeRange,
  type UptimeSummary,
} from '@homora/shared';
import { ChevronDown } from 'lucide-react';
import { Link, useInRouterContext } from 'react-router';
import { deltaPoints } from './detail-view';
import { Button } from '@homora/ui/button';
import { t } from '@/i18n';
import { cn } from '@homora/ui/lib/utils';
import { deltaText, sparklinePaths } from '@/features/monitoring/uptime-view';

import { formatPct, rangeLabel, summaryText } from './uptime-format';
import { UptimeBars } from './uptime-bars';
import { UptimeDetails } from './uptime-details';
/** Availability percentage for the selected period, or a dash while there is too little data. */
export function UptimePercent({ summary }: { summary?: UptimeSummary }) {
  if (!summary) return null;
  return (
    <span
      title={summary.uptimePct === null ? t('uptime.noneHint') : summaryText(summary)}
      className="font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums"
    >
      <span className="sr-only">{t('uptime.label', { range: rangeLabel(summary.range) })}: </span>
      {formatPct(summary.uptimePct)}
    </span>
  );
}

/** Latency of the period as a line; gaps without checks break it. */
function Sparkline({ summary }: { summary: UptimeSummary }) {
  const paths = sparklinePaths(
    summary.buckets.map((bucket) => bucket.avgLatencyMs),
    100,
    24,
  );
  if (paths.length === 0) return <span className="min-w-0 flex-1" aria-hidden="true" />;
  return (
    <svg
      role="img"
      aria-label={t('uptime.sparkline', { range: rangeLabel(summary.range) })}
      viewBox="0 0 100 24"
      preserveAspectRatio="none"
      className="h-6 min-w-0 flex-1 text-accent-text"
    >
      {paths.map((points) => (
        <polyline
          key={points}
          points={points}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}

/** Percentage, latency line and bucket bar on the card; the toggle opens latency and the period selector. */
export function ServiceUptime({
  service,
  summary,
  range,
  onRangeChange,
  monitor,
  onDetails,
}: {
  service: Service;
  summary?: UptimeSummary;
  /** Opens the details drawer; without it the link goes to the full page. */
  onDetails?: () => void;
  range: UptimeRange;
  onRangeChange: (range: UptimeRange) => void;
  /** Alert settings of the service: bars slower than its limit read as degraded. */
  monitor?: MonitorSettings;
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const inRouter = useInRouterContext();
  if (!summary) return null;
  const delta = deltaText(deltaPoints(summary.uptimePct, summary.previousUptimePct));
  const detailPath = `/services/${service.id}`;
  return (
    <div className="relative z-10 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <span className="flex shrink-0 items-baseline gap-2 text-sm">
          <span className="text-muted-foreground">
            {t('uptime.label', { range: rangeLabel(range) })}
          </span>
          <span className="font-mono tabular-nums">{formatPct(summary.uptimePct)}</span>
          {delta && (
            <span
              title={t('detail.deltaHint')}
              className={cn(
                'font-mono text-xs tabular-nums',
                delta.tone === 'up' && 'text-success',
                delta.tone === 'down' && 'text-destructive',
                delta.tone === 'same' && 'text-muted-foreground',
              )}
            >
              {delta.text}
            </span>
          )}
        </span>
        <Sparkline summary={summary} />
        {!onDetails && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-my-1 -mr-2 shrink-0"
            aria-expanded={open}
            aria-controls={panelId}
            aria-label={t('uptime.toggleFor', { name: service.name })}
            onClick={() => setOpen((value) => !value)}
          >
            {t('uptime.toggle')}
            <ChevronDown
              aria-hidden="true"
              className={cn('transition-transform', open && 'rotate-180')}
            />
          </Button>
        )}
      </div>
      <UptimeBars summary={summary} monitor={monitor} axis={!onDetails} />
      <div className="flex justify-end text-xs">
        {onDetails ? (
          <button
            type="button"
            onClick={onDetails}
            aria-label={t('drawer.openFor', { name: service.name })}
            className="text-accent-text hover:underline"
          >
            {t('card.details')} →
          </button>
        ) : inRouter ? (
          <Link to={detailPath} className="text-accent-text hover:underline">
            {t('detail.link')} →
          </Link>
        ) : (
          <a href={detailPath} className="text-accent-text hover:underline">
            {t('detail.link')} →
          </a>
        )}
      </div>
      {!onDetails && open && (
        <UptimeDetails
          id={panelId}
          service={service}
          summary={summary}
          range={range}
          onRangeChange={onRangeChange}
        />
      )}
    </div>
  );
}
