import { Link, useNavigate } from 'react-router';
import type { ListedDevice } from '@homora/contracts';
import { TableCell, TableRow } from '@homora/ui/table';
import { Badge } from '@homora/ui/badge';
import { TriangleAlert } from 'lucide-react';
import { formatBytes } from '@/lib/data-units';
import { formatNumber, t } from '@/i18n';
import { Absent, DeviceRate, DeviceState, SignalBars, Sparkline } from '../device-figures';
import { DeviceIcon } from '../device-icon';
import { devicePath } from '../device-paths';

/** Columns a phone leaves out. */
export const WIDE = 'hidden md:table-cell';

/** Where it hangs: what a source reports, else what a person recorded. */
function Where({ device }: { device: ListedDevice }) {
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

function DayVolume({ device }: { device: ListedDevice }) {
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

export function DeviceRow({ device }: { device: ListedDevice }) {
  const navigate = useNavigate();
  const address = device.addresses[0]?.address;
  return (
    <TableRow
      className="cursor-pointer"
      // The name is the link; the rest of the row follows it for a pointer.
      onClick={(event) => {
        if (!(event.target as Element).closest('a')) void navigate(devicePath(device.uid));
      }}
    >
      <TableCell className="relative w-full max-w-0 py-2 whitespace-normal md:w-auto md:max-w-none">
        <span className="flex min-w-0 items-center gap-2.5">
          <DeviceIcon
            icon={device.icon}
            name={device.name}
            link={device.linkType}
            type={device.deviceType}
            className="max-[400px]:hidden"
          />
          <span className="flex min-w-0 flex-col gap-0.5">
            <Link
              to={devicePath(device.uid)}
              className="rounded-sm font-medium break-words outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
            >
              {device.name}
            </Link>
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <DeviceState state={device.state} className="text-xs" />
              {device.accessPoint && device.stateBasis === 'source' ? (
                <span className="text-xs text-muted-foreground">
                  {t('netdev.reportedBy', { source: device.accessPoint.source.name })}
                </span>
              ) : null}
              {address ? (
                <span className="font-mono text-xs break-all text-muted-foreground">{address}</span>
              ) : null}
              {device.conflicts.length > 0 ? (
                <Badge variant="outline">
                  <TriangleAlert aria-hidden="true" />
                  {t('netdev.review')}
                </Badge>
              ) : null}
            </span>
          </span>
        </span>
      </TableCell>
      <TableCell className={`${WIDE} whitespace-normal`}>
        <Where device={device} />
      </TableCell>
      <TableCell className={WIDE}>
        <SignalBars connection={device.connection} />
      </TableCell>
      <TableCell>
        <DeviceRate usage={device.usage} />
      </TableCell>
      <TableCell className={WIDE}>
        <Sparkline usage={device.usage} />
      </TableCell>
      <TableCell>
        <DayVolume device={device} />
      </TableCell>
    </TableRow>
  );
}
