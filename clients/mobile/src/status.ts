/**
 * The contract of `GET /api/device/status` (see `packages/shared/src/devices.ts` and ADR 0034).
 * This app is built outside the pnpm workspace, so the types are copied here.
 */
export type Availability = 'available' | 'unavailable' | 'unknown';

export type ServiceStatus = {
  id: number;
  name: string;
  status: Availability;
  maintenance: boolean;
  lastCheckedAt: string | null;
  downSince: string | null;
  latencyMs: number | null;
};

export type DeviceStatus = {
  version: 1;
  generatedAt: string;
  summary: { total: number; online: number; offline: number; unknown: number };
  services: ServiceStatus[];
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
const isTime = (value: unknown) => value === null || typeof value === 'string';

const isService = (value: unknown) =>
  isObject(value) &&
  typeof value.id === 'number' &&
  typeof value.name === 'string' &&
  ['available', 'unavailable', 'unknown'].includes(value.status as string) &&
  typeof value.maintenance === 'boolean' &&
  isTime(value.lastCheckedAt) &&
  isTime(value.downSince) &&
  (value.latencyMs === null || typeof value.latencyMs === 'number');

/** Returns null when the answer is not the expected contract (wrong address or newer server). */
export function parseDeviceStatus(value: unknown): DeviceStatus | null {
  if (!isObject(value) || value.version !== 1 || typeof value.generatedAt !== 'string') return null;
  const { summary, services } = value;
  if (!isObject(summary) || !Array.isArray(services) || !services.every(isService)) return null;
  if (!['total', 'online', 'offline', 'unknown'].every((key) => typeof summary[key] === 'number'))
    return null;
  return value as DeviceStatus;
}
