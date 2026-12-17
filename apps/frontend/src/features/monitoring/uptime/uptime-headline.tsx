import type { UptimeRange, UptimeSummary } from '@homora/shared';
import { cn } from '@homora/ui/lib/utils';
import { t } from '@/i18n/index';
import { deltaPoints, deltaText, sparklinePaths } from './uptime-view';
import { formatPct, rangeLabel } from './uptime-format';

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
      className="h-7 min-w-0 flex-1 text-link-teal"
    >
      {paths.map((points) => {
        const samples = points.split(' ');
        const start = samples[0]!.split(',')[0];
        const end = samples.at(-1)!.split(',')[0];
        return (
          <polygon
            key={points}
            points={`${start},24 ${points} ${end},24`}
            fill="currentColor"
            fillOpacity="0.14"
          />
        );
      })}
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

/** The period's uptime, how it changed since the one before, and its latency line. */
export function UptimeHeadline({ summary, range }: { summary: UptimeSummary; range: UptimeRange }) {
  const delta = deltaText(deltaPoints(summary.uptimePct, summary.previousUptimePct));
  return (
    <>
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
    </>
  );
}
