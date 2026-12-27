import { Button } from '@homora/ui/button';
import { Link } from 'react-router';
import type { NetworkDeviceDetail } from '@homora/contracts';
import { t } from '@/i18n';
import { assetPath } from '../paths';
import { DeviceBadges } from './device-badges';
import { DeviceDialog } from './device-dialog';
import { DeviceIcon } from './device-icon';
import { RemoveDevice } from './remove-device';

/** Why the state is what it is; an unknown one asks for an indicator only when none is linked. */
function basis(device: NetworkDeviceDetail) {
  const { accessPoint } = device;
  if (accessPoint && device.stateBasis === 'source')
    return t(`netdev.basis.${accessPoint.connected ? 'connected' : 'disconnected'}`, {
      source: accessPoint.source.name,
    });
  if (device.stateBasis) return t(`netdev.basis.${device.stateBasis}`);
  if (device.conflicts.includes('access-point-disagrees')) return t('netdev.basis.disputed');
  if (device.state === 'stale') return t('netdev.basis.stale');
  const linked = device.services.some((monitor) => monitor.primary);
  return t(linked ? 'netdev.basis.unsettled' : 'netdev.basis.unknown');
}

export function DeviceHeader({ device }: { device: NetworkDeviceDetail }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <DeviceIcon
          icon={device.icon}
          name={device.name}
          type={device.deviceType}
          className="size-20 rounded-xl sm:size-28 [&_img]:size-12 [&>svg]:size-12 [&>svg[data-art]]:size-4/5"
        />
        <div className="min-w-0">
          <h2 className="text-xl break-words">{device.name}</h2>
          <div className="flex flex-wrap items-center gap-2">
            <DeviceBadges device={device} />
          </div>
          <p className="text-sm text-muted-foreground">{basis(device)}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <DeviceDialog device={device} trigger={t('netdev.editAction')} />
        <Button asChild variant="outline" size="sm" className="pointer-coarse:h-11">
          <Link to={assetPath(device.uid)}>{t('netdev.openInventory')}</Link>
        </Button>
        <RemoveDevice device={device} />
      </div>
    </div>
  );
}
