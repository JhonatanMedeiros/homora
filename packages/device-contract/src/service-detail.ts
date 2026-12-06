import { isObject, listOf, numberOr } from './read-fields.js';

/** `GET /api/device/services/:id`, with the period in the `range` query. */
export const DEVICE_SERVICE_PATH = '/api/device/services/:id';

export const DEVICE_RANGES = ['24h', '7d', '30d'] as const;
export type DeviceRange = (typeof DEVICE_RANGES)[number];

export const deviceServicePath = (id: number, range: DeviceRange) =>
  `${DEVICE_SERVICE_PATH.replace(':id', String(id))}?range=${range}`;

export const DEVICE_SLOT_STATES = ['up', 'down', 'partial', 'unknown'] as const;

/** One slice of the period. */
export type DeviceSlot = {
  /** `partial` had both successful and failed checks; `unknown` had neither. */
  status: (typeof DEVICE_SLOT_STATES)[number];
  /** Median of the successful checks. */
  latencyMs: number | null;
};

/** A period in which the service was down; `endedAt` is null while it still is. */
export type DeviceIncident = { id: number; startedAt: string; endedAt: string | null };

export type DeviceServiceDetail = {
  version: 1;
  generatedAt: string;
  serviceId: number;
  range: DeviceRange;
  /** Null while there are too few checks to be meaningful. */
  uptimePct: number | null;
  checks: number;
  latency: { p50Ms: number | null; p95Ms: number | null };
  /** Start of the first slot; each one lasts `slotMs`. */
  start: string;
  slotMs: number;
  slots: DeviceSlot[];
  /** The latest ones, newest first, whatever the range. */
  incidents: DeviceIncident[];
};

const readSlot = (value: unknown): DeviceSlot => {
  const slot = isObject(value) ? value : {};
  return {
    // What cannot be read is unknown, never healthy.
    status: DEVICE_SLOT_STATES.find((state) => state === slot.status) ?? 'unknown',
    latencyMs: numberOr(slot.latencyMs, null),
  };
};

export const readIncident = (value: unknown): DeviceIncident[] =>
  isObject(value) &&
  typeof value.id === 'number' &&
  typeof value.startedAt === 'string' &&
  (value.endedAt === null || typeof value.endedAt === 'string')
    ? [{ id: value.id, startedAt: value.startedAt, endedAt: value.endedAt }]
    : [];

/** Returns null when the answer is not the expected contract. */
export function parseDeviceServiceDetail(value: unknown): DeviceServiceDetail | null {
  if (!isObject(value) || value.version !== 1) return null;
  const { generatedAt, serviceId, start, slotMs } = value;
  const range = DEVICE_RANGES.find((item) => item === value.range);
  if (
    !range ||
    typeof generatedAt !== 'string' ||
    typeof serviceId !== 'number' ||
    typeof start !== 'string' ||
    typeof slotMs !== 'number' ||
    !Array.isArray(value.slots)
  )
    return null;
  const latency = isObject(value.latency) ? value.latency : {};
  return {
    version: 1,
    generatedAt,
    serviceId,
    range,
    uptimePct: numberOr(value.uptimePct, null),
    checks: numberOr(value.checks, 0),
    latency: { p50Ms: numberOr(latency.p50Ms, null), p95Ms: numberOr(latency.p95Ms, null) },
    start,
    slotMs,
    slots: value.slots.map(readSlot),
    incidents: listOf(value.incidents).flatMap((entry) => readIncident(entry)),
  };
}
