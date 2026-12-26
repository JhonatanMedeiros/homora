/** The last measured minute, the period's totals and how much of the period was measured. */
import { networkTrafficRoutes, type TrafficDevice, type TrafficHistory } from '@homora/contracts';
import { DetailsSkeleton } from '@/components/skeletons';
import { StatCard } from '@/components/stat-card';
import { formatBytes, formatMbps } from '@/lib/data-units';
import { formatDuration } from '@/lib/failure-text';
import { useApiQuery } from '@/lib/server-state';
import { formatNumber, formatTime, t } from '@/i18n';
import { barsOf, coveredShare, gapsOf, latestOf } from './traffic-series';

/** Read at one-minute steps whatever period is on screen. */
function LastMinute({ connectionId, device }: { connectionId: number; device: TrafficDevice }) {
  const hour = useApiQuery(
    networkTrafficRoutes.history,
    { query: { connectionId, device: device.device, period: '1h' } },
    { refetchInterval: 30_000 },
  );
  const latest = hour.data && latestOf(barsOf(hour.data));
  if (!hour.data && !hour.isError)
    return ['nettraffic.lastDown', 'nettraffic.lastUp'].map((key) => (
      <DetailsSkeleton
        key={key}
        label={t('common.loading')}
        className="rounded-xl border bg-card p-3"
      />
    ));
  const detail = () => {
    if (latest) return t('nettraffic.at', { time: formatTime(latest.at) });
    if (hour.data) return t('nettraffic.noLast');
    return t('nettraffic.lastFailed');
  };
  const note = latest && hour.isError ? `${detail()} · ${t('netdash.old')}` : detail();
  return (
    <>
      {(
        [
          ['nettraffic.lastDown', latest?.down],
          ['nettraffic.lastUp', latest?.up],
        ] as const
      ).map(([label, value]) => (
        <StatCard
          key={label}
          label={t(label)}
          value={value === null || value === undefined ? '—' : formatMbps(value)}
        >
          {note}
        </StatCard>
      ))}
    </>
  );
}

const percent = (value: number) =>
  formatNumber(value, { style: 'percent', maximumFractionDigits: 0 });

/** A hole shorter than a step empties none, yet still keeps the period from being whole. */
function gapsText(history: TrafficHistory) {
  const { count, ms } = gapsOf(history);
  if (count > 0)
    return t(count === 1 ? 'nettraffic.gapCount_one' : 'nettraffic.gapCount', {
      count,
      duration: formatDuration(ms),
    });
  return coveredShare(history) === 1
    ? t('nettraffic.noGaps')
    : t('nettraffic.shortGaps', { step: formatDuration(history.stepMs) });
}

function share(history: TrafficHistory) {
  const covered = coveredShare(history);
  // Something was measured: it must not round down to the zero that means nothing was.
  return covered === 0 && history.coveredMs > 0 ? `< ${percent(0.01)}` : percent(covered);
}

export function TrafficFigures({
  connectionId,
  device,
  history,
}: {
  connectionId: number;
  device: TrafficDevice;
  history: TrafficHistory;
}) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <LastMinute connectionId={connectionId} device={device} />
      <StatCard label={t('nettraffic.total')} value={formatBytes(history.rxBytes!)}>
        {t('nettraffic.totalSent', { sent: formatBytes(history.txBytes!) })}
      </StatCard>
      <StatCard label={t('nettraffic.coverage')} value={share(history)}>
        {gapsText(history)}
      </StatCard>
    </div>
  );
}
