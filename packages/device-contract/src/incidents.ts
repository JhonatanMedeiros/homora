import { isObject, listOf } from './read-fields.js';
import { readIncident, type DeviceIncident } from './service-detail.js';

/** `GET /api/device/incidents`. */
export const DEVICE_INCIDENTS_PATH = '/api/device/incidents';

/** How far back the outages go, and how many of each list travel at most. */
export const DEVICE_INCIDENT_DAYS = 30;
export const DEVICE_TIMELINE_LIMIT = 100;
export const DEVICE_MAINTENANCE_LIMIT = 50;

export type DeviceTimelineIncident = DeviceIncident & {
  serviceId: number;
  serviceName: string;
  acknowledged?: boolean;
};

/** A maintenance window open now or still ahead. */
export type DeviceMaintenance = {
  id: number;
  serviceId: number;
  serviceName: string;
  startsAt: string;
  endsAt: string;
};

export type DeviceIncidents = {
  version: 1;
  generatedAt: string;
  days: number;
  /** Older outages of the period were left out. */
  truncated: boolean;
  /** Open ones first, then the newest. */
  incidents: DeviceTimelineIncident[];
  /** Soonest first. */
  maintenance: DeviceMaintenance[];
  /** Optional aggregate of open card incidents, independent of the bounded timeline. */
  alertSummary?: { open: number; acknowledged: number };
};

const readTimelineIncident = (value: unknown): DeviceTimelineIncident[] => {
  const [incident] = readIncident(value);
  return incident &&
    isObject(value) &&
    typeof value.serviceId === 'number' &&
    typeof value.serviceName === 'string'
    ? [
        {
          ...incident,
          serviceId: value.serviceId,
          serviceName: value.serviceName,
          ...(typeof value.acknowledged === 'boolean' ? { acknowledged: value.acknowledged } : {}),
        },
      ]
    : [];
};

const readMaintenance = (value: unknown): DeviceMaintenance[] => {
  if (!isObject(value)) return [];
  const { id, serviceId, serviceName, startsAt, endsAt } = value;
  return typeof id === 'number' &&
    typeof serviceId === 'number' &&
    typeof serviceName === 'string' &&
    typeof startsAt === 'string' &&
    typeof endsAt === 'string'
    ? [{ id, serviceId, serviceName, startsAt, endsAt }]
    : [];
};

/** Returns null when the answer is not the expected contract. */
export function parseDeviceIncidents(value: unknown): DeviceIncidents | null {
  if (
    !isObject(value) ||
    value.version !== 1 ||
    typeof value.generatedAt !== 'string' ||
    typeof value.days !== 'number' ||
    // Missing lists must not read as "nothing happened".
    !Array.isArray(value.incidents) ||
    !Array.isArray(value.maintenance)
  )
    return null;
  const summary = isObject(value.alertSummary) ? value.alertSummary : null;
  const validSummary =
    summary &&
    Number.isSafeInteger(summary.open) &&
    Number.isSafeInteger(summary.acknowledged) &&
    typeof summary.open === 'number' &&
    typeof summary.acknowledged === 'number' &&
    summary.open >= 0 &&
    summary.acknowledged >= 0 &&
    summary.acknowledged <= summary.open;
  return {
    version: 1,
    generatedAt: value.generatedAt,
    days: value.days,
    truncated: value.truncated === true,
    incidents: listOf(value.incidents).flatMap((entry) => readTimelineIncident(entry)),
    maintenance: listOf(value.maintenance).flatMap((entry) => readMaintenance(entry)),
    ...(validSummary
      ? {
          alertSummary: {
            open: summary.open as number,
            acknowledged: summary.acknowledged as number,
          },
        }
      : {}),
  };
}
