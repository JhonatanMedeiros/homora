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
export { createIncidentStore, type IncidentTransition } from './incidents/index.js';
export {
  checksBetween,
  heldMonitors,
  heldSince,
  incidentsBetween,
  measurementFailuresBetween,
  type CheckTally,
  type WindowedIncident,
} from './incidents/index.js';
export { createIncidentUpdateStore } from './incident-updates.js';
export {
  IncidentUpdateError,
  incidentMessageSchema,
  type IncidentAudit,
  type IncidentAuthor,
  type UpdateInput,
} from './incident-update-rows.js';
export {
  AGENT_SILENT,
  createMeasurementGuard,
  type MeasurementIncident,
  type MeasurementTransition,
} from './measurement.js';
export { createMeasurers, type AgentMeasurer } from './measurers.js';
export { createMaintenanceStore, MaintenanceError } from './maintenance/index.js';
export { maintenanceSummary } from './maintenance/index.js';
export { serviceSignature } from './signature.js';
export { createMonitoringTrustStore } from './trust/index.js';
export {
  createMonitoringSource,
  monitoringTargets,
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
export { isCheckStale, isConnectivityReference, referenceKind } from './connectivity.js';
export { resolveCheckTarget } from './target.js';
export { UPTIME_MIN_CHECKS, uptimeSummarizerOf } from './uptime.js';
export { certificateReading } from './certificate-reading.js';
export { operationalSummary } from './operational/index.js';
export { monitoringCoverage } from './coverage/index.js';
export { investigateIncident } from './incidents/index.js';
export { readIncidentFacts, readResolvedIncidents, type IncidentFacts } from './incidents/index.js';
export { createProbeStore, type ProbeStore } from './probes/index.js';
export {
  createPublicStatus,
  PUBLIC_DAYS,
  setMonitorPublic,
  type PublicMonitoring,
  type PublicState,
} from './public-status/index.js';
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
export { registerIncidentUpdateRoutes } from './incidents/index.js';
export { registerServiceMaintenanceRoutes } from './maintenance/index.js';
export { registerPublicStatusRoutes } from './public-status/index.js';
export { registerServiceIncidentRoutes } from './incidents/index.js';
export { registerIncidentInvestigationRoutes } from './incidents/index.js';
export { registerOperationalSummaryRoutes } from './operational/index.js';
export { registerMonitoringCoverageRoutes } from './coverage/index.js';
export { registerProbeRoutes } from './probes/index.js';
export { registerMonitoringTrustRoutes } from './trust/index.js';
export { registerMcpOperationalTools } from './monitoring.mcp.js';
export { registerMcpMonitoringReadTools } from './monitoring-read.mcp.js';
export { statusOverview } from './status-overview.js';
export { pageWidgetRow } from './operational/index.js';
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
export { createHeartbeatEngine, heartbeatTokenMatches } from './heartbeat-runtime/index.js';
export { createHeartbeatConfig } from './heartbeat-config/index.js';
export { startHeartbeatScheduler } from './heartbeat-runtime/index.js';
export { deviceHeartbeatStates, heartbeatMonitorRoster } from './heartbeat-views/index.js';
export { heartbeatTransferNames, importHeartbeats } from './heartbeat-transfer/index.js';
