import { DeviceScreen } from './device-screen';
import { DevicesScreen } from './devices-screen';

/** The Devices view of the Network page: the list, or one device. */
export function DevicesView({ uid }: { uid?: string }) {
  return uid ? <DeviceScreen key={uid} uid={uid} /> : <DevicesScreen />;
}
