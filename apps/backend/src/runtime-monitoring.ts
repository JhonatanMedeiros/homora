import type { FastifyBaseLogger } from 'fastify';
import { getSqliteHandle } from '@homora/db';
import { createVault } from './core/vault.js';
import {
  createDegradedSince,
  createIncidentStore,
  createMaintenanceStore,
  createMeasurers,
  createMonitorView,
  createMonitoringSource,
  createMonitoringTrustStore,
  createObservationStore,
  createPublicStatus,
  createRollupStore,
  createServiceMonitor,
  startServiceMonitor,
  type IncidentTransition,
  type ServiceStatus,
} from './modules/monitoring/index.js';
import { createAgentChecks } from './modules/discovery/index.js';
import { captureIncidentContext } from './modules/knowledge/index.js';
import { createTagStore } from './modules/services/index.js';
import { createAuditLog } from './core/audit.js';
import { createInbox, createNotifications } from './modules/notifications/index.js';
import { recordMeasurement } from './runtime-measurement.js';
import type { Log } from './core/logger.js';

type MonitorRows = Parameters<NonNullable<Parameters<typeof createServiceMonitor>[3]>>[0];
type Measured = {
  observe: (rows: MonitorRows, states: Record<number, ServiceStatus>) => void;
  mask: (states: Record<number, ServiceStatus>) => Record<number, ServiceStatus>;
};

/**
 * One monitor cycle as the rest of the process may see it. Observations keep the raw result.
 * Notifications, latency tracking and incidents see the masked result, so a failure that belongs
 * to the measurer does not become an outage of every service.
 */
export function publishMonitorCycle(
  deps: {
    observations: { publish: (rows: MonitorRows, states: Record<number, ServiceStatus>) => void };
    measurement: Measured;
    degradedSince: { observe: (rows: MonitorRows, states: Record<number, ServiceStatus>) => void };
    notifications: { publish: (rows: MonitorRows, states: Record<number, ServiceStatus>) => void };
    incidents: { observe: (rows: MonitorRows, states: Record<number, ServiceStatus>) => void };
    log: Log;
  },
  rows: MonitorRows,
  states: Record<number, ServiceStatus>,
) {
  // Each step is isolated: a failure in one must not stop the others, but it is never silent.
  try {
    deps.observations.publish(rows, states);
  } catch (error) {
    deps.log.error({ err: error }, 'could not publish service observations');
  }
  // What the monitor measured is kept as it is, but a failure that is the measurer's must not
  // become alerts or incidents of the services: those two see the masked states.
  let judged: Record<number, ServiceStatus>;
  try {
    deps.measurement.observe(rows, states);
    judged = deps.measurement.mask(states);
  } catch (error) {
    deps.log.error({ err: error }, 'could not evaluate whether monitoring can measure');
    return;
  }
  try {
    deps.degradedSince.observe(rows, judged);
  } catch (error) {
    deps.log.error({ err: error }, 'could not track observed latency degradation');
  }
  try {
    deps.notifications.publish(rows, judged);
  } catch (error) {
    deps.log.error({ err: error }, 'could not queue status notifications');
  }
  try {
    deps.incidents.observe(rows, judged);
  } catch (error) {
    deps.log.error({ err: error }, 'could not update incidents');
  }
}

type Sqlite = ReturnType<typeof getSqliteHandle>;

function recordIncident(
  log: FastifyBaseLogger,
  inbox: ReturnType<typeof createInbox>,
  notifications: Pick<ReturnType<typeof createNotifications>, 'cancelForIncident'>,
  sqlite: Sqlite,
) {
  return (transition: IncidentTransition) => {
    if (transition.kind === 'down') captureContext(sqlite, transition.incidentId, log);
    if (transition.kind === 'up')
      notifications.cancelForIncident(transition.incidentId, transition.confirmedAt);
    log.info(
      {
        incident: transition.incidentId,
        service: transition.serviceId,
        reason: transition.reason,
        ...(transition.httpStatus === null ? {} : { httpStatus: transition.httpStatus }),
      },
      transition.kind === 'down' ? 'incident opened' : 'incident closed',
    );
    inbox.record(transition);
  };
}

/** Similar-incident evidence is auxiliary: failing to keep it must not lose the transition. */
export function captureContext(sqlite: Sqlite, incidentId: number, log: Log) {
  try {
    captureIncidentContext(sqlite, incidentId);
  } catch (error) {
    log.error({ err: error }, 'could not record the context of an incident');
  }
}

function maintenanceIds(
  maintenance: ReturnType<typeof createMaintenanceStore>,
  log: FastifyBaseLogger,
) {
  return (at: number) => {
    try {
      return new Set(maintenance.active(at).keys());
    } catch (error) {
      log.error({ err: error }, 'could not read maintenance windows; checking every service');
      return new Set<number>();
    }
  };
}

function trustBundle(
  monitoringTrust: ReturnType<typeof createMonitoringTrustStore>,
  log: FastifyBaseLogger,
) {
  return () => {
    try {
      return monitoringTrust.read().trust;
    } catch (error) {
      log.error({ err: error }, 'could not read the monitoring trust bundle');
      return null;
    }
  };
}

type ServiceMonitorParts = {
  observations: ReturnType<typeof createObservationStore>;
  measurement: ReturnType<typeof createMeasurers>;
  degradedSince: ReturnType<typeof createDegradedSince>;
  notifications: ReturnType<typeof createNotifications>;
  incidents: ReturnType<typeof createIncidentStore>;
  maintenance: ReturnType<typeof createMaintenanceStore>;
  monitoringTrust: ReturnType<typeof createMonitoringTrustStore>;
  monitoringSource: ReturnType<typeof createMonitoringSource>;
  agentChecks: ReturnType<typeof createAgentChecks>;
  log: FastifyBaseLogger;
};

function openServiceMonitor(parts: ServiceMonitorParts) {
  const { observations, measurement, degradedSince, notifications, incidents, log } = parts;
  return createServiceMonitor(
    async () => parts.monitoringSource.list(),
    undefined,
    undefined,
    (rows, states) =>
      publishMonitorCycle(
        { observations, measurement, degradedSince, notifications, incidents, log },
        rows,
        states,
      ),
    maintenanceIds(parts.maintenance, log),
    trustBundle(parts.monitoringTrust, log),
    log,
    () => parts.agentChecks.readings(),
  );
}

type MonitoringRecords = {
  sqlite: Sqlite;
  rollup: ReturnType<typeof createRollupStore>;
  observations: ReturnType<typeof createObservationStore>;
  notifications: ReturnType<typeof createNotifications>;
  inbox: ReturnType<typeof createInbox>;
  incidents: ReturnType<typeof createIncidentStore>;
  measurement: ReturnType<typeof createMeasurers>;
  maintenance: ReturnType<typeof createMaintenanceStore>;
  monitoringTrust: ReturnType<typeof createMonitoringTrustStore>;
  agentChecks: ReturnType<typeof createAgentChecks>;
  log: FastifyBaseLogger;
};

function finishMonitoring(records: MonitoringRecords) {
  const { sqlite, observations, incidents, maintenance, measurement, notifications, log } = records;
  const monitorView = createMonitorView(sqlite, {
    observations,
    incidents,
    maintenance,
    measurement,
  });
  const tagStore = createTagStore(sqlite);
  // An old backend process may have stopped without clearing its last observation.
  observations.clear();
  const monitoringSource = createMonitoringSource(sqlite);
  const degradedSince = createDegradedSince(sqlite);
  const serviceMonitor = openServiceMonitor({
    observations,
    measurement,
    degradedSince,
    notifications,
    incidents,
    maintenance,
    monitoringTrust: records.monitoringTrust,
    monitoringSource,
    agentChecks: records.agentChecks,
    log,
  });
  return {
    rollup: records.rollup,
    observations,
    notifications,
    inbox: records.inbox,
    incidents,
    measurement,
    maintenance,
    monitorView,
    tagStore,
    monitoringSource,
    degradedSince,
    serviceMonitor,
    publicStatus: createPublicStatus(sqlite, observations, measurement),
    agentChecks: records.agentChecks,
  };
}

export function openMonitoring(
  sqlite: Sqlite,
  vault: ReturnType<typeof createVault> | undefined,
  log: FastifyBaseLogger,
  audit: ReturnType<typeof createAuditLog>,
  monitoringTrust: ReturnType<typeof createMonitoringTrustStore>,
  retention?: import('./modules/notifications/index.js').AlertRetentionPolicy,
) {
  const rollup = createRollupStore(sqlite);
  const observations = createObservationStore(sqlite, rollup);
  const notifications = createNotifications(sqlite, vault, log, { retention });
  const inbox = createInbox(sqlite);
  inbox.prune();
  const incidents = createIncidentStore(sqlite, recordIncident(log, inbox, notifications, sqlite));
  const agentChecks = createAgentChecks(sqlite);
  const measurement = createMeasurers(
    sqlite,
    recordMeasurement(log, inbox, audit, notifications),
    () => agentChecks.measurers(),
  );
  const maintenance = createMaintenanceStore(sqlite);
  return finishMonitoring({
    sqlite,
    rollup,
    observations,
    notifications,
    inbox,
    incidents,
    measurement,
    maintenance,
    monitoringTrust,
    agentChecks,
    log,
  });
}

export function startRuntime(parts: ReturnType<typeof openMonitoring>, log: FastifyBaseLogger) {
  return () => {
    try {
      parts.rollup.backfill();
    } catch (error) {
      // The long-range charts stay empty; checks keep working.
      log.error({ err: error }, 'could not backfill the uptime rollup');
    }
    try {
      parts.incidents.rebuildFromHistory(parts.monitoringSource.list());
    } catch (error) {
      // Incidents are auxiliary: the dashboard stays usable without them.
      log.error({ err: error }, 'could not rebuild incidents from history');
    }
    const stopServiceMonitor = startServiceMonitor(parts.serviceMonitor);
    return async () => {
      stopServiceMonitor();
      await parts.notifications.stop();
    };
  };
}
