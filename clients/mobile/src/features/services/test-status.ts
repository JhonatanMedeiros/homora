import type { DeviceServiceStatus, DeviceStatus } from '@homora/device-contract';

/** Synthetic answers for the tests of this folder. */
export const service = (
  id: number,
  extra: Partial<DeviceServiceStatus> = {},
): DeviceServiceStatus => ({
  id,
  name: `Service ${id}`,
  status: 'available',
  maintenance: false,
  lastCheckedAt: null,
  downSince: null,
  latencyMs: null,
  degraded: false,
  groupId: null,
  position: 0,
  pinned: false,
  pinnedPosition: null,
  icon: '',
  url: null,
  links: [],
  ...extra,
});

export const status = (
  services: DeviceServiceStatus[],
  extra: Partial<DeviceStatus> = {},
): DeviceStatus => ({
  version: 1,
  generatedAt: '2026-01-01T10:00:00.000Z',
  features: ['cards'],
  groups: [],
  summary: {
    total: services.length,
    online: services.filter((item) => item.status === 'available').length,
    offline: services.filter((item) => item.status === 'unavailable').length,
    unknown: services.filter((item) => item.status === 'unknown').length,
    degraded: services.filter((item) => item.degraded).length,
  },
  services,
  ...extra,
});
