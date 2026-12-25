import {
  DEVICE_FEATURES,
  type DeviceGroup,
  type DeviceHeartbeat,
  type DeviceLink,
  type DeviceServiceStatus,
  type DeviceStatus,
} from './status.js';
import { readCapacity } from './read-capacity.js';
import { readNetwork } from './read-network.js';
import { isObject, listOf, numberOr } from './read-fields.js';

const isTime = (value: unknown): value is string | null =>
  value === null || typeof value === 'string';

/** True for the only addresses an app may open: `http` or `https`, without user or password. */
export function isOpenableUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return (
      (url.protocol === 'http:' || url.protocol === 'https:') && !url.username && !url.password
    );
  } catch {
    return false;
  }
}

const readLink = (value: unknown): DeviceLink[] =>
  isObject(value) && typeof value.name === 'string' && isOpenableUrl(value.url)
    ? [
        {
          name: value.name,
          type: typeof value.type === 'string' ? value.type : null,
          url: value.url,
        },
      ]
    : [];

const readGroup = (value: unknown): DeviceGroup[] =>
  isObject(value) && typeof value.id === 'number' && typeof value.name === 'string'
    ? [{ id: value.id, name: value.name }]
    : [];

/**
 * The fields of the first version are required. Later ones fall back to "nothing", so that an older
 * server, or one value an app cannot use, never hides the status.
 */
function readService(value: unknown): DeviceServiceStatus | null {
  if (!isObject(value)) return null;
  const { id, name, status, maintenance, lastCheckedAt, downSince, latencyMs } = value;
  if (
    typeof id !== 'number' ||
    typeof name !== 'string' ||
    (status !== 'available' && status !== 'unavailable' && status !== 'unknown') ||
    typeof maintenance !== 'boolean' ||
    !isTime(lastCheckedAt) ||
    !isTime(downSince) ||
    !(latencyMs === null || typeof latencyMs === 'number')
  )
    return null;
  return {
    id,
    name,
    status,
    maintenance,
    lastCheckedAt,
    downSince,
    latencyMs,
    degraded: value.degraded === true,
    groupId: numberOr(value.groupId, null),
    position: numberOr(value.position, 0),
    pinned: value.pinned === true,
    pinnedPosition: numberOr(value.pinnedPosition, null),
    icon: typeof value.icon === 'string' ? value.icon : '',
    url: isOpenableUrl(value.url) ? value.url : null,
    links: listOf(value.links).flatMap((entry) => readLink(entry)),
  };
}

function readHeartbeat(value: unknown): DeviceHeartbeat[] {
  if (!isObject(value)) return [];
  const { id, name, status, maintenance, lastCheckedAt } = value;
  if (
    typeof id !== 'number' ||
    typeof name !== 'string' ||
    (status !== 'available' && status !== 'unavailable' && status !== 'unknown') ||
    typeof maintenance !== 'boolean' ||
    !isTime(lastCheckedAt)
  )
    return [];
  return [
    {
      id,
      name,
      status,
      maintenance,
      lastCheckedAt,
      ...(typeof value.serviceId === 'number' &&
      Number.isSafeInteger(value.serviceId) &&
      value.serviceId > 0
        ? { serviceId: value.serviceId }
        : {}),
      manuallyResolved: value.manuallyResolved === true,
    },
  ];
}

/** Returns null when the answer is not the expected contract (wrong address or newer server). */
export function parseDeviceStatus(value: unknown): DeviceStatus | null {
  if (!isObject(value) || value.version !== 1 || typeof value.generatedAt !== 'string') return null;
  const { summary } = value;
  if (!isObject(summary) || !Array.isArray(value.services)) return null;
  const { total, online, offline, unknown } = summary;
  if (
    typeof total !== 'number' ||
    typeof online !== 'number' ||
    typeof offline !== 'number' ||
    typeof unknown !== 'number'
  )
    return null;
  const services = value.services.map(readService);
  if (!services.every((service) => service !== null)) return null;
  const offered = listOf(value.features);
  const capacity = readCapacity(value.capacity);
  const network = readNetwork(value.network);
  return {
    version: 1,
    generatedAt: value.generatedAt,
    features: DEVICE_FEATURES.filter((feature) => offered.includes(feature)),
    summary: { total, online, offline, unknown, degraded: numberOr(summary.degraded, 0) },
    groups: listOf(value.groups).flatMap((entry) => readGroup(entry)),
    services,
    ...(value.servicesTruncated === true ? { servicesTruncated: true } : {}),
    ...(capacity ? { capacity } : {}),
    ...(network ? { network } : {}),
    ...(Array.isArray(value.heartbeats)
      ? {
          heartbeats: value.heartbeats.flatMap(readHeartbeat),
          heartbeatsTruncated: value.heartbeatsTruncated === true,
        }
      : {}),
  };
}
