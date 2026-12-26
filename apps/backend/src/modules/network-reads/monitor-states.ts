import type { DatabaseSync } from 'node:sqlite';
import {
  createIncidentStore,
  createMaintenanceStore,
  createMonitorView,
  createObservationStore,
} from '../monitoring/index.js';

/** The stored state of every monitor; the stdio process has no running monitor to ask. */
export const monitorStates = (db: DatabaseSync) => () =>
  new Map(
    createMonitorView(db, {
      observations: createObservationStore(db),
      incidents: createIncidentStore(db),
      maintenance: createMaintenanceStore(db),
    })
      .list({ audience: 'rest' })
      .monitors.map((monitor) => [
        monitor.id,
        {
          status: monitor.state.status,
          stale: monitor.state.stale,
          checkedAt: monitor.state.lastAttempt,
        },
      ]),
  );
