/**
 * The incidents and measurement failures that touch a stretch of time, for readers that put them
 * beside other history. They are read where the monitor keeps them, never copied.
 */
import type { DatabaseSync } from 'node:sqlite';
import { and, desc, eq, gte, inArray, isNull, lte, or } from 'drizzle-orm';
import {
  heartbeats,
  measurementIncidents,
  monitors,
  serviceIncidents,
  services,
  syncDatabase,
} from '@homora/db';
import type { Incident } from '@homora/shared';

export type WindowedIncident = {
  incident: Incident;
  name: string;
  hasService: boolean;
  isHeartbeat: boolean;
};

/** Newest first by start. Null `monitorIds` means every monitor. */
export function incidentsBetween(
  db: DatabaseSync,
  from: number,
  to: number,
  monitorIds: number[] | null,
  limit: number,
): WindowedIncident[] {
  return syncDatabase(db)
    .select({
      row: serviceIncidents,
      name: monitors.name,
      service: services.id,
      heartbeat: heartbeats.monitorId,
    })
    .from(serviceIncidents)
    .innerJoin(monitors, eq(monitors.id, serviceIncidents.serviceId))
    .leftJoin(services, eq(services.id, serviceIncidents.serviceId))
    .leftJoin(heartbeats, eq(heartbeats.monitorId, serviceIncidents.serviceId))
    .where(
      and(
        lte(serviceIncidents.startedAt, to),
        or(isNull(serviceIncidents.endedAt), gte(serviceIncidents.endedAt, from)),
        monitorIds === null ? undefined : inArray(serviceIncidents.serviceId, monitorIds),
      ),
    )
    .orderBy(desc(serviceIncidents.startedAt), desc(serviceIncidents.id))
    .limit(limit)
    .all()
    .map(({ row, name, service, heartbeat }) => ({
      incident: { ...row, origin: row.origin === 'manual' ? 'manual' : 'automatic' },
      name,
      hasService: service !== null,
      isHeartbeat: heartbeat !== null,
    }));
}

const failedMonitors = (text: string): number[] => {
  try {
    const parsed: unknown = JSON.parse(text);
    return Array.isArray(parsed)
      ? parsed.flatMap((item: unknown) => {
          const id = (item as { id?: unknown } | null)?.id;
          return typeof id === 'number' ? [id] : [];
        })
      : [];
  } catch {
    return [];
  }
};

/** Periods in which checks could not tell a failed service from a failed measurer. */
export function measurementFailuresBetween(
  db: DatabaseSync,
  from: number,
  to: number,
  monitorIds: number[] | null,
  limit: number,
) {
  const rows = syncDatabase(db)
    .select()
    .from(measurementIncidents)
    .where(
      and(
        lte(measurementIncidents.startedAt, to),
        or(isNull(measurementIncidents.endedAt), gte(measurementIncidents.endedAt, from)),
      ),
    )
    .orderBy(desc(measurementIncidents.startedAt), desc(measurementIncidents.id))
    .all()
    .filter(
      (row) =>
        monitorIds === null || failedMonitors(row.monitors).some((id) => monitorIds.includes(id)),
    );
  return rows.slice(0, limit).map((row) => ({
    id: row.id,
    startedAt: row.startedAt,
    endedAt: row.endedAt,
    reason: row.reason,
    failing: row.failing,
    measured: row.measured,
    remote: row.sourceId !== null,
  }));
}
