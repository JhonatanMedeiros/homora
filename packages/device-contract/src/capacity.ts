/** A bounded, read-only summary; identifiers, source addresses and history stay on the server. */
export const DEVICE_CAPACITY_LIMIT = 20;
export type DeviceCapacityItem = {
  id: string;
  name: string;
  metric: 'cpu' | 'memory' | 'disk';
  freshness: 'fresh' | 'stale' | 'unavailable';
  severity: 'normal' | 'attention' | 'critical' | null;
  maintenance?: 'active' | 'missing';
  /** Last observed percentage; null means no valid observation. */
  percent: number | null;
  observedAt: string | null;
};
export type DeviceCapacity = { items: DeviceCapacityItem[]; truncated: boolean };
