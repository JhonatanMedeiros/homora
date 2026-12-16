import type { FastifyInstance } from 'fastify';
import { registerMonitoringCoverageRoutes } from './coverage/index.js';
import { registerIncidentRoutes, type IncidentsModuleDependencies } from './incidents.module.js';
import { registerServiceMaintenanceRoutes } from './maintenance/index.js';
import { registerOperationalSummaryRoutes } from './operational/index.js';
import { createProbeStore } from './probes/index.js';
import { registerHeartbeatRoutes, type HeartbeatModuleServices } from './heartbeat-routes/index.js';
import { registerProbeRoutes } from './probes/index.js';
import { registerPublicStatusRoutes } from './public-status/index.js';
import { registerMonitoringTrustRoutes } from './trust/index.js';

export type MonitoringModuleDependencies = IncidentsModuleDependencies &
  HeartbeatModuleServices & {
    serviceMonitor: Parameters<typeof registerProbeRoutes>[2];
    monitoringTrust: Parameters<typeof registerMonitoringTrustRoutes>[1];
    publicStatus: Parameters<typeof registerPublicStatusRoutes>[1];
    incidents: { invalidateOverview(): void };
    maintenance: Parameters<typeof registerServiceMaintenanceRoutes>[1];
  };

/** Monitors, incidents, maintenance and the public status page. */
export function registerMonitoringModule(app: FastifyInstance, deps: MonitoringModuleDependencies) {
  const { sqlite, auth, audit, events, serviceMonitor } = deps;
  events.subscribe('monitor.changed', () => {
    deps.incidents.invalidateOverview();
    deps.publicStatus.invalidate();
  });
  events.subscribe('incident.proposed', ({ serviceId }) =>
    events.publish('monitor.changed', { serviceId }),
  );
  registerHeartbeatRoutes(app, deps);
  registerMonitoringTrustRoutes(app, deps.monitoringTrust, serviceMonitor, auth, audit);
  registerPublicStatusRoutes(app, deps.publicStatus, auth, audit);
  registerIncidentRoutes(app, deps);
  registerOperationalSummaryRoutes(app, sqlite);
  registerMonitoringCoverageRoutes(app, sqlite);
  registerServiceMaintenanceRoutes(app, deps.maintenance, serviceMonitor, auth, audit, sqlite);
  registerProbeRoutes(app, createProbeStore(sqlite), serviceMonitor, auth, audit);
}
