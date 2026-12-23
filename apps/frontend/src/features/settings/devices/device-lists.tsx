import type { Device } from '@homora/shared';
import { DeviceList } from './device-list';
import { ReviewDevices } from './review-devices';

export function DeviceLists({
  devices,
  busy,
  onRevoke,
}: {
  devices: Device[];
  busy: boolean;
  onRevoke: (device: Device) => void;
}) {
  return (
    <>
      <DeviceList devices={devices} busy={busy} onRevoke={onRevoke} />
      <ReviewDevices devices={devices} />
    </>
  );
}
