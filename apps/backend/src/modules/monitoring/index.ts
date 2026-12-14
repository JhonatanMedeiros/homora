/**
 * Public interface of the monitoring capability: check scheduling and probing, observation
 * history, hourly rollups, uptime, incidents and maintenance windows.
 *
 * Everything outside `monitoring/` imports from here. Internals (probe classification, network
 * checks, response-body matching, uptime SQL) stay private to the folder. The server composition
 * (`app.ts`), the SQLite schema/migrations and the destination policy (`network-policy.ts`,
 * `network-request.ts`) deliberately remain outside this folder as trusted boundaries.
 * See docs/architecture.md ("Monitoring capability").
 */
export { createDegradedSince } from './degraded-since.js';
export {
  createServiceMonitor,
  startServiceMonitor,
  type AgentReading,
  type CheckResult,
  type ServiceStatus,
  type StatusReason,
} from './monitor.js';
export { createObservationStore } from './observations.js';
export { createRollupStore } from './rollup.js';
export { createIncidentStore, type IncidentTransition } from './incidents.js';
export {
  createIncidentUpdateStore,
  IncidentUpdateError,
  incidentMessageSchema,
  type IncidentAudit,
  type IncidentAuthor,
  type UpdateInput,
} from './incident-updates.js';
export {
  AGENT_SILENT,
  createMeasurementGuard,
  type MeasurementIncident,
  type MeasurementTransition,
} from './measurement.js';
export { createMeasurers, type AgentMeasurer } from './measurers.js';
export { createMaintenanceStore, MaintenanceError } from './maintenance.js';
export { maintenanceSummary } from './maintenance-summary.js';
export { serviceSignature } from './signature.js';
export { createMonitoringTrustStore } from './trust.js';
export {
  createMonitoringSource,
  toMonitoringService,
  type MonitoringService,
} from './service-source.js';
export {
  createMonitorView,
  MONITOR_UPTIME_DAYS,
  type MonitorAudience,
  type MonitorView,
  type MonitorRosterEntry,
  type MonitorViewList,
  type PublicUptimeChart,
} from './monitor-view.js';
export { resolveCheckTarget } from './target.js';
export { UPTIME_MIN_CHECKS, uptimeSummarizerOf } from './uptime.js';
export { certificateReading } from './certificate-reading.js';
export { operationalSummary } from './operational-summary.js';
export { monitoringCoverage } from './coverage.js';
export { investigateIncident } from './incident-investigation.js';
export { readIncidentFacts, readResolvedIncidents, type IncidentFacts } from './incident-facts.js';
export { createProbeStore, type ProbeStore } from './probes.js';
export {
  createPublicStatus,
  PUBLIC_DAYS,
  setMonitorPublic,
  type PublicMonitoring,
  type PublicState,
} from './public-status.js';
export {
  incidentQuerySchema,
  incidentReportSchema,
  incidentUpdateEditSchema,
  incidentUpdateSchema,
  latencyQuerySchema,
  maintenanceSchema,
  monitorSettingsSchema,
  publicStatusSettingsSchema,
  servicePublicSchema,
} from '@homora/contracts';
export { registerIncidentUpdateRoutes } from './incident-updates.routes.js';
export { registerServiceMaintenanceRoutes } from './maintenance.routes.js';
export { registerPublicStatusRoutes } from './public-status.routes.js';
export { registerServiceIncidentRoutes } from './incidents.routes.js';
export { registerIncidentInvestigationRoutes } from './incident-investigation.routes.js';
export { registerOperationalSummaryRoutes } from './operational-summary.routes.js';
export { registerMonitoringCoverageRoutes } from './coverage.routes.js';
export { registerProbeRoutes } from './probes.routes.js';
export { registerMonitoringTrustRoutes } from './trust.routes.js';
export { registerMcpOperationalTools } from './monitoring.mcp.js';
export { registerMcpMonitoringReadTools } from './monitoring-read.mcp.js';
export { statusOverview } from './status-overview.js';
export { pageWidgetRow } from './operational-rows.js';
export {
  incidentReportChangeSchema,
  incidentReportProposal,
  incidentUpdateChangeSchema,
  incidentUpdateProposal,
  maintenanceChangeSchema,
  maintenanceProposal,
  probeChangeSchema,
  probeProposal,
  publicVisibilityChangeSchema,
  publicVisibilityProposal,
} from './monitoring.proposals.js';
export { registerMonitoringModule } from './monitoring.module.js';
export { createHeartbeatEngine, heartbeatTokenMatches } from './heartbeat-engine.js';
export { createHeartbeatConfig } from './heartbeat-config.js';
export { startHeartbeatScheduler } from './heartbeat-scheduler.js';
export { deviceHeartbeatStates, heartbeatMonitorRoster } from './heartbeat-projection.js';
export { heartbeatTransferNames, importHeartbeats } from './heartbeat-transfer.js';
