import type { NativeColors } from '@homora/design-tokens';
import type { DeviceServiceStatus } from '@homora/device-contract';

export const statusColor = (
  colors: NativeColors,
  { status, degraded }: Pick<DeviceServiceStatus, 'status' | 'degraded'>,
) => {
  if (status === 'unavailable') return colors.down;
  if (status === 'unknown') return colors.muted;
  return degraded ? colors.warn : colors.ok;
};
