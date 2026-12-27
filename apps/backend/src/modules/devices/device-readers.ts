import type { ServiceStatus } from '@homora/shared';
import { DEVICE_INCIDENT_DAYS, DEVICE_TIMELINE_LIMIT } from '@homora/device-contract';
import {
  deviceHeartbeatStates,
  type createIncidentStore,
  createMaintenanceStore,
  createMeasurementGuard,
  createMonitorView,
  createObservationStore,
  createServiceMonitor,
} from '../monitoring/index.js';
import { createServiceAttention, type createServiceConfiguration } from '../services/index.js';
import type { DeviceReaders } from './devices.routes.js';
import type { createDeviceHosts } from './hosts.js';
import { deviceIncidents } from './incidents.js';
import { DEVICE_INCIDENT_LIMIT, deviceServiceDetail } from './service-detail.js';
import { deviceCapacity } from '../capacity/index.js';
import { readDeviceNetwork } from './network-references.js';
import { deviceStatus } from './status.js';
import { and, count, eq, inArray, isNotNull, isNull, or } from 'drizzle-orm';
import {
  alertIncidentAcknowledgements,
  heartbeats,
  serviceIncidents,
  services,
  syncDatabase,
} from '@homora/db';

export type DeviceReaderSources = {
  sqlite: Parameters<typeof createServiceAttention>[0];
  configuration: ReturnType<typeof createServiceConfiguration>;
  monitorView: ReturnType<typeof createMonitorView>;
  measurement: Pick<ReturnType<typeof createMeasurementGuard>, 'current' | 'present'>;
  serviceMonitor: ReturnType<typeof createServiceMonitor>;
  incidents: ReturnType<typeof createIncidentStore>;
  maintenance: ReturnType<typeof createMaintenanceStore>;
  observations: ReturnType<typeof createObservationStore>;
};

/** The status document: every monitor's state as the device audience sees it. */
async function readStatus(
  deps: DeviceReaderSources,
  attention: ReturnType<typeof createServiceAttention>,
  deviceHosts: ReturnType<typeof createDeviceHosts>,
) {
  const { configuration, incidents } = deps;
  const pictured = deps.monitorView.list({
    audience: 'device',
    states: deps.measurement.present(deps.serviceMonitor.snapshot()),
  });
  const states: Record<number, ServiceStatus> = {};
  const open: Record<number, { startedAt: number }> = {};
  const degraded = new Map<number, boolean>();
  for (const row of pictured.monitors) {
    states[row.id] = {
      status: row.state.status,
      lastAttempt: row.state.lastAttempt,
      reason: row.state.reason,
      httpStatus: row.state.httpStatus,
      latencyMs: row.state.latencyMs,
    };
    if (row.openIncident) open[row.id] = { startedAt: row.openIncident.startedAt };
    degraded.set(row.id, row.degraded);
  }
  return deviceStatus({
    hosts: await deviceHosts.available(),
    capacity: deviceCapacity(deps.sqlite),
    network: readDeviceNetwork(deps, Date.now()),
    heartbeats: deviceHeartbeatStates(deps.sqlite, Date.now()),
    services: configuration.listServices(),
    groups: configuration.listGroups(),
    pages: configuration.listPages(),
    states,
    incidents: open,
    settings: incidents.settings(),
    degraded,
    pins: { ids: attention.pinnedIds(), order: attention.pinnedOrder() },
  });
}

function readIncidents(deps: DeviceReaderSources) {
  const { configuration, incidents } = deps;
  const now = Date.now();
  const timeline = incidents.ofCardsSince(
    now - DEVICE_INCIDENT_DAYS * 24 * 3_600_000,
    DEVICE_TIMELINE_LIMIT + 1,
    true,
  );
  const database = syncDatabase(deps.sqlite);
  const acknowledgedIds = new Set(
    timeline.length > 0
      ? database
          .select({ id: alertIncidentAcknowledgements.incidentId })
          .from(alertIncidentAcknowledgements)
          .where(
            inArray(
              alertIncidentAcknowledgements.incidentId,
              timeline.map((incident) => incident.id),
            ),
          )
          .all()
          .map(({ id }) => id)
      : [],
  );
  const alertSummary = database
    .select({
      open: count(serviceIncidents.id),
      acknowledged: count(alertIncidentAcknowledgements.incidentId),
    })
    .from(serviceIncidents)
    .leftJoin(services, eq(services.id, serviceIncidents.serviceId))
    .leftJoin(heartbeats, eq(heartbeats.monitorId, serviceIncidents.serviceId))
    .leftJoin(
      alertIncidentAcknowledgements,
      eq(alertIncidentAcknowledgements.incidentId, serviceIncidents.id),
    )
    .where(
      and(
        isNull(serviceIncidents.endedAt),
        or(isNotNull(services.id), isNotNull(heartbeats.monitorId)),
      ),
    )
    .get()!;
  return deviceIncidents(
    {
      services: [...configuration.listServices(), ...deviceHeartbeatStates(deps.sqlite, now).items],
      incidents: timeline,
      maintenance: deps.maintenance.upcoming(now),
      acknowledgedIds,
      alertSummary,
    },
    now,
  );
}

/** Builds the documents the phone and watch apps read from the application's own stores. */
export function createDeviceReaders(
  deps: DeviceReaderSources,
  deviceHosts: ReturnType<typeof createDeviceHosts>,
): DeviceReaders {
  const { configuration, incidents, observations } = deps;
  const attention = createServiceAttention(deps.sqlite);
  return {
    hosts: () => deviceHosts.read(),
    status: () => readStatus(deps, attention, deviceHosts),
    incidents: () => readIncidents(deps),
    service: (id, range) => {
      if (!configuration.listServices().some((service) => service.id === id)) return null;
      const now = Date.now();
      const uptime = observations.uptime(range, now, id)[id];
      if (!uptime) return null;
      return deviceServiceDetail(
        {
          serviceId: id,
          range,
          uptime,
          latency: observations.latency(id, range, now),
          incidents: incidents.list(id, DEVICE_INCIDENT_LIMIT, undefined, true).incidents,
        },
        now,
      );
    },
  };
}
