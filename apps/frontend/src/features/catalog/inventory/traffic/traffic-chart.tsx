/** The rates of one period as mirrored bars, with its peak and averages in words. */
import type { TrafficHistory } from '@homora/contracts';
import { Card, CardContent, CardHeader, CardTitle } from '@homora/ui/card';
import { formatMbps } from '@/lib/data-units';
import { formatDuration } from '@/lib/failure-text';
import { formatDateTime, formatTime, t } from '@/i18n';
import { TrafficBars } from './traffic-bars';
import { barsOf, rate } from './traffic-series';

export function TrafficChart({ history }: { history: TrafficHistory }) {
  const { period, stepMs, rxBytes, txBytes, coveredMs } = history;
  const bars = barsOf(history);
  const peak = (side: 'down' | 'up') =>
    formatMbps(Math.max(0, ...bars.map((bar) => bar[side] ?? 0)));
  const step = formatDuration(stepMs);
  const missing = bars.filter((bar) => bar.down === null).length;
  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={3}>
          {t('nettraffic.chartTitle', { period: t(`nettraffic.period.${period}`) })}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex min-w-0 flex-col gap-2">
        <p className="m-0 text-sm tabular-nums">
          {t('nettraffic.peak', { step, down: peak('down'), up: peak('up') })}
        </p>
        <TrafficBars
          bars={bars}
          formatAt={period === '1h' ? formatTime : formatDateTime}
          label={t('nettraffic.chartLabel', {
            down: peak('down'),
            up: peak('up'),
            count: missing,
          })}
          tableLabel={t('nettraffic.table')}
          className="h-44"
        />
        <p className="m-0 text-xs text-muted-foreground tabular-nums">
          {t('nettraffic.averages', {
            down: formatMbps(rate(rxBytes, coveredMs) ?? 0),
            up: formatMbps(rate(txBytes, coveredMs) ?? 0),
          })}{' '}
          {t('nettraffic.step', { step })} {t('nettraffic.hint')}
        </p>
      </CardContent>
    </Card>
  );
}
