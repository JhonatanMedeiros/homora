import type { FastifyBaseLogger } from 'fastify';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { createVault } from './core/vault.js';
import {
  createMonitoringTrustStore,
  createHeartbeatEngine,
  createHeartbeatConfig,
  startHeartbeatScheduler,
} from './modules/monitoring/index.js';
import { createProposalService } from './modules/agents/index.js';
import { createServiceConfiguration } from './modules/services/index.js';
import { createAuditLog } from './core/audit.js';
import { createAppearance, createCustomCss } from './modules/appearance/index.js';
import { captureContext, openMonitoring, startRuntime } from './runtime-monitoring.js';
import { createEventBus, type EventBus } from './core/events.js';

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
  retention?: import('./modules/notifications/index.js').AlertRetentionPolicy,
) {
  const sqlite = getSqliteHandle(db);
  const configuration = createServiceConfiguration(sqlite);
  const monitoringTrust = createMonitoringTrustStore(sqlite);
  const audit = createAuditLog(sqlite, Date.now, log);
  const appearance = createAppearance(sqlite);
  const customCss = createCustomCss(sqlite);
  // Modules created later subscribe to what proposals change, without mutable references.
  const events = createEventBus();
  const proposals = openProposals(sqlite, configuration, events);
  const opened = openMonitoring(sqlite, vault, log, audit, monitoringTrust, retention);
  const { engine: heartbeatEngine, config: heartbeatConfig } = openHeartbeats(
    sqlite,
    opened,
    events,
    log,
  );
  const startMonitoring = startRuntime(opened, log);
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
    events,
    heartbeatEngine,
    heartbeatConfig,
    start: () =>
      startMonitoringWithHeartbeats(sqlite, heartbeatEngine, events, log, startMonitoring),
  };
}

function openHeartbeats(
  sqlite: ReturnType<typeof getSqliteHandle>,
  opened: ReturnType<typeof openMonitoring>,
  events: EventBus,
  log: FastifyBaseLogger,
) {
  const engine = createHeartbeatEngine(sqlite, opened.inbox.record, (transition) => {
    if (transition.kind === 'down') captureContext(sqlite, transition.incidentId, log);
    opened.notifications.publishHeartbeat(transition);
    events.publish('monitor.changed', { serviceId: transition.serviceId });
  });
  const config = createHeartbeatConfig(sqlite);
  return { engine, config };
}

function startMonitoringWithHeartbeats(
  sqlite: ReturnType<typeof getSqliteHandle>,
  engine: ReturnType<typeof createHeartbeatEngine>,
  events: EventBus,
  log: FastifyBaseLogger,
  startMonitoring: ReturnType<typeof startRuntime>,
) {
  const stopMonitoring = startMonitoring();
  const stopHeartbeats = startHeartbeatScheduler(
    sqlite,
    engine,
    (serviceId) => events.publish('monitor.changed', { serviceId }),
    log,
  );
  return async () => {
    stopHeartbeats();
    await stopMonitoring();
  };
}

function openProposals(
  sqlite: ReturnType<typeof getSqliteHandle>,
  configuration: ReturnType<typeof createServiceConfiguration>,
  events: EventBus,
) {
  return createProposalService(
    sqlite,
    configuration,
    (connectionId) => events.publish('connection.deleted', { connectionId }),
    (write) => events.publish('incident.proposed', write),
  );
}
