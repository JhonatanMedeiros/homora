import type { DatabaseSync } from 'node:sqlite';
import { createIncidentStore } from './incidents/index.js';
import { createMaintenanceStore } from './maintenance/index.js';
import { createMonitorView } from './monitor-view.js';
import { createObservationStore } from './observations.js';
import { countRow } from './operational/index.js';

/** Monitor states, open incidents and active maintenance windows, as the Home header counts them. */
export function statusOverview(db: DatabaseSync) {
  const now = Date.now();
  // Built on use. Registration must not require the incident tables: some callers
  // construct the server against a partial database and never ask for this overview.
  const monitorView = createMonitorView(db, {
    observations: createObservationStore(db),
    incidents: createIncidentStore(db),
    maintenance: createMaintenanceStore(db),
  });
  const states = { available: 0, unavailable: 0, unknown: 0, degraded: 0, maintenance: 0 };
  for (const row of monitorView.list({ audience: 'rest', now }).monitors) {
    const state =
      row.maintenanceWindow || row.state.reason === 'maintenance'
        ? 'maintenance'
        : row.degraded
          ? 'degraded'
          : row.state.status;
    states[state] += 1;
  }
  // Window rows, not monitors: two overlapping windows on one monitor count as two.
  const open = countRow.parse(
    db
      .prepare(
        "SELECT COUNT(*) AS n FROM service_incidents WHERE ended_at IS NULL AND origin='automatic'",
      )
      .get(),
  );
  const maintenance = countRow.parse(
    db
      .prepare('SELECT COUNT(*) AS n FROM service_maintenance WHERE starts_at<=? AND ends_at>?')
      .get(now, now),
  );
  return { states, openIncidents: open.n, activeMaintenance: maintenance.n };
}
