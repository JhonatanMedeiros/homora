/** The cells of a row that have states of their own. */
import { TriangleAlert } from 'lucide-react';
import type { ListedDevice } from '@homora/contracts';
import { Badge } from '@homora/ui/badge';
import { formatBytes } from '@/lib/data-units';
import { formatNumber, t } from '@/i18n';
import { Absent } from '../device-figures';

/** Where it hangs: what a source reports, else what a person recorded. */
export function Where({ device }: { device: ListedDevice }) {
  const { connection, peer, host } = device;
  // The signal column already says "cable" for it.
  const saidBySignal = peer?.medium === 'cable' && connection?.linkType === 'wired';
  if (connection?.accessPoint) return <span>{connection.accessPoint}</span>;
  if (peer)
    return (
      <span className="flex flex-col">
        <span>{peer.name}</span>
        {saidBySignal ? null : (
          <span className="text-xs text-muted-foreground">{t(`netdev.medium.${peer.medium}`)}</span>
        )}
      </span>
    );
  if (host)
    return (
      <span className="flex flex-col">
        <span>{host.name}</span>
        <span className="text-xs text-muted-foreground">{t('netdev.host')}</span>
      </span>
    );
  return <Absent />;
}

export function DayVolume({ device }: { device: ListedDevice }) {
  const { usage } = device;
  if (!usage) return <Absent label={t('netdev.notMeasured')} />;
  const hours = formatNumber(usage.dayCoveredMs / 3_600_000, { maximumFractionDigits: 1 });
  return (
    <span
      className="font-mono text-xs tabular-nums"
      title={t('netdev.dayTitle', {
        down: formatBytes(usage.dayDownloadBytes),
        up: formatBytes(usage.dayUploadBytes),
        hours,
      })}
    >
      {formatBytes(usage.dayDownloadBytes + usage.dayUploadBytes)}
    </span>
  );
}

export const ReviewBadge = () => (
  <Badge variant="outline">
    <TriangleAlert aria-hidden="true" />
    {t('netdev.review')}
  </Badge>
);
