/**
 * What one device shows. Planned addresses and linked services are the inventory's own sections,
 * so there is a single place where each is recorded.
 */
import type { NetworkDeviceDetail } from '@homora/contracts';
import { DeviceHeader } from './device-header';
import { DeviceReadings } from './device-readings';
import { DeviceConflicts, DeviceSummary, ObservedAddresses } from './device-summary';
import { DeviceUsageSection } from './device-usage';
import { InventorySections } from './inventory-sections';
import { LinkWaiting } from './link-waiting';

export function DeviceBody({ device }: { device: NetworkDeviceDetail }) {
  return (
    <div className="flex flex-col gap-6">
      <DeviceHeader device={device} />
      <DeviceConflicts device={device} />
      <DeviceUsageSection device={device} />
      <DeviceSummary device={device} />
      <ObservedAddresses device={device} />
      <InventorySections uid={device.uid} />
      <DeviceReadings device={device} />
      <LinkWaiting uid={device.uid} />
    </div>
  );
}
