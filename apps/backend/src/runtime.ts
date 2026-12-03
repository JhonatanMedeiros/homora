import type { FastifyBaseLogger } from 'fastify';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { createVault } from './vault.js';
import { createMonitoringTrustStore } from './monitoring/index.js';
import { createProposalService } from './proposals/index.js';
import { createServiceConfiguration } from './services/index.js';
import { createAuditLog } from './audit.js';
import { createAppearance, createCustomCss } from './appearance/index.js';
import { openMonitoring, startRuntime } from './runtime-monitoring.js';

type Database = ReturnType<typeof createDatabase>['db'];

/** The monitor ticks every 10 seconds; this many without a finished cycle means it stopped. */
export const MONITOR_STALE_MS = 120_000;

export type MonitorHealth = 'starting' | 'ok' | 'stalled';

/** Whether the check loop is keeping up. Pure, so the health route is not required to test it. */
export function monitorHealthStatus(
  lastCycleAt: number | null,
  startedAt: number,
  now: number,
): MonitorHealth {
  if (lastCycleAt === null) return now - startedAt > MONITOR_STALE_MS ? 'stalled' : 'starting';
  return now - lastCycleAt > MONITOR_STALE_MS ? 'stalled' : 'ok';
}

export { publishMonitorCycle } from './runtime-monitoring.js';

/**
 * Stores, the monitor and the measurement guard. HTTP registration stays in `createApp`.
 * `start` is called after the trust routes exist, matching the previous startup order.
 */
export function createRuntime(
  db: Database,
  vault: ReturnType<typeof createVault> | undefined,
  log: FastifyBaseLogger,
) {
  const sqlite = getSqliteHandle(db);
  const configuration = createServiceConfiguration(sqlite);
  const monitoringTrust = createMonitoringTrustStore(sqlite);
  const audit = createAuditLog(sqlite, Date.now, log);
  const appearance = createAppearance(sqlite);
  const customCss = createCustomCss(sqlite);
  const deletedConnection: { current: (id: number) => void } = { current: () => {} };
  // Bound once the incident update routes exist. Proposals can resolve a report before that.
  const late: { announceResolvedIncident?: (serviceId: number, incidentId: number) => void } = {};
  const proposals = createProposalService(
    sqlite,
    configuration,
    (id) => deletedConnection.current(id),
    (serviceId, incidentId) => late.announceResolvedIncident?.(serviceId, incidentId),
  );
  const opened = openMonitoring(sqlite, vault, log, audit, monitoringTrust);
  return {
    sqlite,
    configuration,
    monitoringTrust,
    audit,
    appearance,
    customCss,
    proposals,
    observations: opened.observations,
    notifications: opened.notifications,
    inbox: opened.inbox,
    incidents: opened.incidents,
    measurement: opened.measurement,
    maintenance: opened.maintenance,
    monitorView: opened.monitorView,
    tagStore: opened.tagStore,
    monitoringSource: opened.monitoringSource,
    degradedSince: opened.degradedSince,
    serviceMonitor: opened.serviceMonitor,
    publicStatus: opened.publicStatus,
    agentChecks: opened.agentChecks,
    deletedConnection,
    late,
    start: startRuntime(opened, log),
  };
}
