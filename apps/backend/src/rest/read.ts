import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { isDegraded } from '@homora/shared';
import {
  createObservationStore,
  createMeasurementGuard,
  createMaintenanceStore,
  createIncidentStore,
} from '../monitoring/index.js';

const monitorRow = z.object({
  id: z.number(),
  name: z.string(),
  category: z.string().nullable(),
  degradedLatencyMs: z.number().nullable(),
});
const incidentRow = z.object({
  id: z.number(),
  serviceId: z.number(),
  serviceName: z.string(),
  startedAt: z.number(),
  endedAt: z.number().nullable(),
});

export type Measurement = Pick<ReturnType<typeof createMeasurementGuard>, 'current'>;

const rows = (db: DatabaseSync, probes: boolean) =>
  z.array(monitorRow).parse(
    db
      .prepare(`SELECT m.id,m.name,s.category,settings.degraded_latency_ms AS degradedLatencyMs
    FROM monitors m LEFT JOIN services s ON s.id=m.id LEFT JOIN service_monitor_settings settings ON settings.service_id=m.id
    WHERE s.id IS ${probes ? '' : 'NOT '}NULL ORDER BY m.id`)
      .all(),
  );

/** Explicit projections omit addresses, check configuration and incident reasons. */
export function createRestReader(db: DatabaseSync, measurement: Measurement) {
  const observations = createObservationStore(db);
  const maintenance = createMaintenanceStore(db);
  const incidents = createIncidentStore(db);
  const monitors = (probes: boolean) => {
    const states = new Map(observations.list().map((row) => [row.id, row]));
    const active = maintenance.active();
    const open = incidents.open();
    const blind = measurement.current() !== null;
    return rows(db, probes).map((row) => {
      const state = states.get(row.id);
      const status: 'up' | 'down' | 'degraded' | 'maintenance' | 'unknown' =
        active.has(row.id) || state?.reason === 'maintenance'
          ? 'maintenance'
          : blind
            ? 'unknown'
            : isDegraded(row, state?.status ?? 'unknown', state?.latencyMs)
              ? 'degraded'
              : state?.status === 'available'
                ? 'up'
                : state?.status === 'unavailable'
                  ? 'down'
                  : 'unknown';
      const incident = open[row.id];
      return {
        id: row.id,
        name: row.name,
        group: row.category,
        state: status,
        lastCheckedAt: state?.lastAttempt ?? null,
        latencyMs: state?.latencyMs ?? null,
        openIncident: incident ? { id: incident.id, startedAt: incident.startedAt } : null,
      };
    });
  };
  return {
    services: () => monitors(false),
    probes: () => monitors(true),
    status() {
      const counts = { up: 0, down: 0, degraded: 0, maintenance: 0, unknown: 0 };
      for (const row of [...monitors(false), ...monitors(true)]) counts[row.state]++;
      return { counts, canMeasure: measurement.current() === null };
    },
    incidents: (open: boolean, limit: number, before?: number) =>
      listIncidents(db, open, limit, before),
  };
}

function listIncidents(db: DatabaseSync, open: boolean, limit: number, before?: number) {
  const result = z.array(incidentRow).parse(
    db
      .prepare(`SELECT i.id,i.service_id AS serviceId,m.name AS serviceName,i.started_at AS startedAt,i.ended_at AS endedAt
        FROM service_incidents i JOIN monitors m ON m.id=i.service_id WHERE (?=0 OR i.ended_at IS NULL) AND (? IS NULL OR i.id<?) ORDER BY i.id DESC LIMIT ?`)
      .all(open ? 1 : 0, before ?? null, before ?? null, limit + 1),
  );
  const items = result.slice(0, limit);
  return { incidents: items, nextBefore: result.length > limit ? items.at(-1)!.id : null };
}
