import { Link, useNavigate } from 'react-router';
import type { ListedDevice } from '@homora/contracts';
import { TableCell, TableRow } from '@homora/ui/table';
import { t } from '@/i18n';
import { DeviceRate, DeviceState, SignalBars, Sparkline } from '../device-figures';
import { DeviceIcon } from '../device-icon';
import { devicePath } from '../device-paths';
import { DeviceMenu } from './device-menu';
import { DayVolume, ReviewBadge, Where } from './row-cells';

/** Columns a phone leaves out. */
export const WIDE = 'hidden md:table-cell';

export function DeviceRow({ device }: { device: ListedDevice }) {
  const navigate = useNavigate();
  const address = device.addresses[0]?.address;
  return (
    <DeviceMenu device={device}>
      {(name) => (
        <TableRow
          className="cursor-pointer"
          // The name is the link; the rest of the row follows it for a pointer. The menu is drawn
          // elsewhere, so a click in it reaches here without being inside the row.
          onClick={(event) => {
            const target = event.target as Element;
            if (event.currentTarget.contains(target) && !target.closest('a'))
              void navigate(devicePath(device.uid));
          }}
        >
          <TableCell className="relative w-full max-w-0 py-2 whitespace-normal md:w-auto md:max-w-none">
            <span className="flex min-w-0 items-center gap-2.5">
              <DeviceIcon
                icon={device.icon}
                name={device.name}
                type={device.deviceType}
                className="max-[400px]:size-8"
              />
              <span className="flex min-w-0 flex-col gap-0.5">
                <Link
                  ref={name}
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
                    <span className="font-mono text-xs break-all text-muted-foreground">
                      {address}
                    </span>
                  ) : null}
                  {device.conflicts.length > 0 ? <ReviewBadge /> : null}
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
      )}
    </DeviceMenu>
  );
}
