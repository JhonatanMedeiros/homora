import { formatAgo, t } from '@/i18n';
import { DeviceArt } from '@/components/device-art';
import { DetailsSkeleton } from '@/components/skeletons';
import { StatCard } from '@/components/stat-card';
import { internetStateText, useInternetStatus } from './internet-status';

const DOTS = {
  ok: 'success',
  partial: 'warning',
  down: 'destructive',
  unknown: 'unknown',
  none: 'unknown',
} as const;

export function InternetStat() {
  const { status, isError } = useInternetStatus();
  const latest = status?.latest;
  if (!status && !isError)
    return (
      <DetailsSkeleton label={t('common.loading')} className="rounded-xl border bg-card p-3" />
    );
  const detail = () => {
    if (!status) return t('network.references.failed');
    if (status.state === 'none') return t('network.internet.noReference');
    if (!latest) return t('network.internet.noCurrent');
    return [
      latest.lastAttempt === null
        ? ''
        : t('network.internet.checked', { ago: formatAgo(latest.lastAttempt) }),
      latest.latencyMs === null ? '' : `${latest.latencyMs} ms`,
      t('network.internet.references', { count: status.answering, total: status.measured }),
    ]
      .filter(Boolean)
      .join(' · ');
  };
  return (
    <StatCard
      art={<DeviceArt kind="internet" className="size-12" />}
      label={t('network.internet')}
      // A state that could not be read again is not said to be the state now.
      dot={isError ? 'unknown' : status && DOTS[status.state]}
      to="/network/internet"
      value={status ? (isError ? t('network.state.stale') : internetStateText(status.state)) : '—'}
    >
      {detail()}
    </StatCard>
  );
}
