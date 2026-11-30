import type { NativeColors } from '@homora/design-tokens';
import type { Availability } from '@homora/device-contract';

export const statusColor = (colors: NativeColors, status: Availability) =>
  status === 'available' ? colors.ok : status === 'unavailable' ? colors.down : colors.muted;
