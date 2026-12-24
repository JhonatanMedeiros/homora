/** Totals, average rates and their line for one period. */
import type { TrafficHistory } from '@homora/contracts';
import { SeriesChart } from '@/components/series-chart';
import { formatBytes, formatMbps } from '@/lib/data-units';
import { formatDateTime, formatNumber, t } from '@/i18n';
import { Details } from '../section';

/** Bits per second over the time actually measured; null where nothing was. */
const rate = (bytes: number | null, coveredMs: number) =>
  bytes === null || coveredMs <= 0 ? null : (bytes * 8_000) / coveredMs;

export function Measured({ history }: { history: TrafficHistory }) {
  const { from, to, points, rxBytes, txBytes, coveredMs } = history;
  if (rxBytes === null || txBytes === null)
    return <p className="text-sm text-muted-foreground">{t('nettraffic.nothing')}</p>;
  const average = (bytes: number) => formatMbps(rate(bytes, coveredMs) ?? 0);
  const covered = Math.min(1, coveredMs / Math.max(1, to - from));
  const gaps = points.some((point) => point.rxBytes === null);
  return (
    <>
      <Details
        items={[
          [t('nettraffic.receivedTotal'), formatBytes(rxBytes)],
          [t('nettraffic.sentTotal'), formatBytes(txBytes)],
          [t('nettraffic.receivedAverage'), average(rxBytes)],
          [t('nettraffic.sentAverage'), average(txBytes)],
          [
            t('nettraffic.coverage'),
            formatNumber(covered, { style: 'percent', maximumFractionDigits: 0 }),
          ],
        ]}
      />
      <SeriesChart
        label={t('nettraffic.chart')}
        times={points.map((point) => point.at)}
        from={from}
        to={to}
        series={[
          {
            name: t('nettraffic.received'),
            values: points.map((point) => rate(point.rxBytes, point.coveredMs)),
          },
          {
            name: t('nettraffic.sent'),
            values: points.map((point) => rate(point.txBytes, point.coveredMs)),
          },
        ]}
        format={formatMbps}
        formatTime={formatDateTime}
        missing={t('nettraffic.notMeasured')}
        table={{ label: t('nettraffic.table'), time: t('nettraffic.time') }}
      />
      {gaps ? <p className="text-xs text-muted-foreground">{t('nettraffic.gaps')}</p> : null}
    </>
  );
}
