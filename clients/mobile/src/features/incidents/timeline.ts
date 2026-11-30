import type { DeviceIncidents, DeviceTimelineIncident } from '@homora/device-contract';

export type OutageDay = {
  /** Local midnight of the day, to label it. */
  day: string;
  incidents: DeviceTimelineIncident[];
};

const dayOf = (iso: string) => {
  const date = new Date(iso);
  date.setHours(0, 0, 0, 0);
  return date.toISOString();
};

/**
 * Open outages apart, and the finished ones by the day they started, newest first. A window that
 * has begun is in progress; the others are scheduled.
 */
export function timeline({ incidents, maintenance }: DeviceIncidents, now: number = Date.now()) {
  const days = new Map<string, DeviceTimelineIncident[]>();
  for (const incident of incidents
    .filter((item) => item.endedAt !== null)
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))) {
    const day = dayOf(incident.startedAt);
    days.set(day, [...(days.get(day) ?? []), incident]);
  }
  const running = maintenance.filter((item) => Date.parse(item.endsAt) > now);
  return {
    open: incidents.filter((item) => item.endedAt === null),
    days: [...days].map(([day, items]): OutageDay => ({ day, incidents: items })),
    current: running.filter((item) => Date.parse(item.startsAt) <= now),
    scheduled: running.filter((item) => Date.parse(item.startsAt) > now),
  };
}
