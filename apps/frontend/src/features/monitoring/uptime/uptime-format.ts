import { type UptimeBucket, type UptimeRange, type UptimeSummary } from '@homora/shared';
import { formatDateTime, formatNumber, formatTime, t } from '@/i18n/index';
import { reasonText } from '@/lib/failure-text';
import { type BarState } from '@/features/monitoring/uptime/uptime-view';

export const BAR_COLOR: Record<BarState, string> = {
  up: 'bg-success/85',
  slow: 'bg-warning',
  down: 'bg-destructive',
  partial: 'bg-[linear-gradient(to_bottom,var(--destructive)_50%,var(--success)_50%)]',
  unknown: 'bg-border',
};

export const BAR_LABEL: Record<
  BarState,
  | 'status.available'
  | 'uptime.bucket.slow'
  | 'status.unavailable'
  | 'uptime.bucket.partial'
  | 'uptime.bucket.unknown'
> = {
  up: 'status.available',
  slow: 'uptime.bucket.slow',
  down: 'status.unavailable',
  partial: 'uptime.bucket.partial',
  unknown: 'uptime.bucket.unknown',
};

/** Width of one period of the bar, per range (mirrors the backend windows). */
export const BUCKET_MS: Record<UptimeRange, number> = {
  '24h': 30 * 60_000,
  '7d': 2 * 3_600_000,
  '30d': 6 * 3_600_000,
};

export const formatPct = (pct: number | null) =>
  pct === null ? t('uptime.none') : `${formatNumber(pct, { maximumFractionDigits: 2 })}%`;

export const rangeLabel = (range: UptimeRange) => t(`uptime.range.${range}`);

/** The summary also goes in the label: colors alone say nothing to a screen reader. */
export function summaryText(summary: UptimeSummary) {
  const range = rangeLabel(summary.range);
  return summary.uptimePct === null
    ? t('uptime.summaryNone', { range, checks: summary.checks })
    : t('uptime.summary', {
        pct: formatPct(summary.uptimePct),
        range,
        checks: summary.checks,
        down: summary.downChecks,
      });
}

/** What one period says: when, how it went, why it failed and how fast it was. */
export function describeBucket(bucket: UptimeBucket, state: BarState, range: UptimeRange) {
  const start = Date.parse(bucket.start);
  const end = start + BUCKET_MS[range];
  const when =
    range === '24h'
      ? `${formatTime(start)} – ${formatTime(end)}`
      : `${formatDateTime(start)} – ${formatTime(end)}`;
  const facts: string[] = [];
  if (bucket.reason) facts.push(reasonText(bucket.reason, bucket.httpStatus));
  if (typeof bucket.avgLatencyMs === 'number')
    facts.push(t('uptime.bar.latency', { ms: Math.round(bucket.avgLatencyMs) }));
  if (state === 'unknown' && !bucket.checks) facts.push(t('uptime.bar.none'));
  else if (bucket.checks) facts.push(t('uptime.bar.checks', { count: bucket.checks }));
  return { when, label: t(BAR_LABEL[state]), facts };
}
