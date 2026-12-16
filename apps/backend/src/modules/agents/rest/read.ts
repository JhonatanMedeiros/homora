import type { DatabaseSync } from 'node:sqlite';
import { eq } from 'drizzle-orm';
import { monitors as monitorTable, syncDatabase } from '@homora/db';
import { z } from 'zod';
import {
  createObservationStore,
  createMeasurementGuard,
  createMaintenanceStore,
  createIncidentStore,
  createMonitorView,
} from '../../monitoring/index.js';

const incidentRow = z.object({
  id: z.number(),
  serviceId: z.number(),
  serviceName: z.string(),
  startedAt: z.number(),
  endedAt: z.number().nullable(),
});

export type Measurement = Pick<ReturnType<typeof createMeasurementGuard>, 'current'>;

/** Explicit projections omit addresses, check configuration and incident reasons. */
export function createRestReader(db: DatabaseSync, measurement: Measurement) {
  const observations = createObservationStore(db);
  const maintenance = createMaintenanceStore(db);
  const incidents = createIncidentStore(db);
  const view = createMonitorView(db, { observations, incidents, maintenance, measurement });
  const monitors = (probes: boolean) => {
    const picture = view.list({ audience: 'rest', cards: !probes });
    const blind = picture.measurement !== null;
    return picture.monitors.map((row) => {
      const status: 'up' | 'down' | 'degraded' | 'maintenance' | 'unknown' =
        row.maintenanceWindow || row.state.reason === 'maintenance'
          ? 'maintenance'
          : blind
            ? 'unknown'
            : row.degraded
              ? 'degraded'
              : row.state.status === 'available'
                ? 'up'
                : row.state.status === 'unavailable'
                  ? 'down'
                  : 'unknown';
      return {
        id: row.id,
        name: row.name,
        group: row.category,
        state: status,
        lastCheckedAt: row.state.lastAttempt,
        latencyMs: row.state.latencyMs,
        openIncident: row.openIncident
          ? { id: row.openIncident.id, startedAt: row.openIncident.startedAt }
          : null,
      };
    });
  };
  return {
    services: () => monitors(false),
    probes() {
      const marked = referenceIds(db);
      return monitors(true).map((row) =>
        Object.assign(row, { connectivityReference: marked.has(row.id) }),
      );
    },
    status() {
      const counts = { up: 0, down: 0, degraded: 0, maintenance: 0, unknown: 0 };
      for (const row of [...monitors(false), ...monitors(true)]) counts[row.state]++;
      return { counts, canMeasure: measurement.current() === null };
    },
    incidents: (open: boolean, limit: number, before?: number) =>
      listIncidents(db, open, limit, before),
  };
}

/** Monitors the operator marked as connectivity references (ADR 0056). */
function referenceIds(db: DatabaseSync) {
  const rows = syncDatabase(db)
    .select({ id: monitorTable.id })
    .from(monitorTable)
    .where(eq(monitorTable.connectivityReference, true))
    .all();
  return new Set(rows.map((row) => row.id));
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
