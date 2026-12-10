import {
  DEVICE_INCIDENT_DAYS,
  DEVICE_MAINTENANCE_LIMIT,
  DEVICE_TIMELINE_LIMIT,
  type DeviceIncidents,
} from '@homora/device-contract';
import type { Incident, Maintenance } from '@homora/shared';

export type DeviceIncidentSources = {
  services: readonly { id: number; name: string }[];
  /** Outages of the period, open ones first; one more than the limit tells that some are left. */
  incidents: readonly Pick<Incident, 'id' | 'serviceId' | 'startedAt' | 'endedAt'>[];
  /** Windows open now or still ahead, soonest first. */
  maintenance: readonly Pick<Maintenance, 'id' | 'serviceId' | 'startsAt' | 'endsAt'>[];
  acknowledgedIds?: ReadonlySet<number>;
  alertSummary?: { open: number; acknowledged: number };
};

const time = (value: number) => new Date(value).toISOString();

/** What a device may read about outages and maintenance: when, never why or any note. */
export function deviceIncidents(
  { services, incidents, maintenance, acknowledgedIds, alertSummary }: DeviceIncidentSources,
  now: number = Date.now(),
): DeviceIncidents {
  const names = new Map(services.map(({ id, name }) => [id, name]));
  /** Only named card and heartbeat targets are shown to a device. */
  const named = <T extends { serviceId: number }>(items: readonly T[]) =>
    items.flatMap((item) => {
      const serviceName = names.get(item.serviceId);
      return serviceName === undefined ? [] : [{ item, serviceName }];
    });
  const outages = named(incidents);
  return {
    version: 1,
    generatedAt: time(now),
    days: DEVICE_INCIDENT_DAYS,
    truncated: outages.length > DEVICE_TIMELINE_LIMIT,
    incidents: outages
      .slice(0, DEVICE_TIMELINE_LIMIT)
      .map(({ item: { id, serviceId, startedAt, endedAt }, serviceName }) =>
        Object.assign(
          {
            id,
            startedAt: time(startedAt),
            endedAt: endedAt === null ? null : time(endedAt),
            serviceId,
            serviceName,
          },
          acknowledgedIds ? { acknowledged: acknowledgedIds.has(id) } : {},
        ),
      ),
    maintenance: named(maintenance)
      .slice(0, DEVICE_MAINTENANCE_LIMIT)
      .map(({ item: { id, serviceId, startsAt, endsAt }, serviceName }) => ({
        id,
        serviceId,
        serviceName,
        startsAt: time(startsAt),
        endsAt: time(endsAt),
      })),
    ...(alertSummary ? { alertSummary } : {}),
  };
}
