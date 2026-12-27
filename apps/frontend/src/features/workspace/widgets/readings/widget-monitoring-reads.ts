import type {
  MonitoringAvailability,
  MonitoringCertificates,
  MonitoringIncidents,
  MonitoringMaintenance,
} from '@homora/widgets';
import type {
  MonitoringAvailabilityQuery,
  MonitoringMaintenanceQuery,
  MonitoringProblemsQuery,
  MonitoringQuery,
  MonitoringTargetOption,
} from '@homora/widgets/ui';
import {
  groups as groupRoutes,
  heartbeatRoutes,
  pages as pageRoutes,
  probes as probeRoutes,
  services as serviceRoutes,
  widgetSources,
} from '@homora/contracts';
import { api } from '@/lib/api-client';
import { shareApi } from '@/lib/server-state';

const monitoring = widgetSources.monitoring;
/** A monitoring source that cannot be read reads as unavailable, whatever the cause. */
const sourceFailed = (): never => {
  throw new Error('Monitoring source failed');
};

export function readConnectivity(signal: AbortSignal) {
  return api.request(monitoring.connectivity, { signal }).catch(sourceFailed);
}
export function readSummary(groups: number[], pages: number[], signal: AbortSignal) {
  const query = new URLSearchParams();
  if (groups.length > 0) query.set('groups', groups.join(','));
  if (pages.length > 0) query.set('pages', pages.join(','));
  return api
    .request(monitoring.summary, { query: Object.fromEntries(query), signal })
    .catch(sourceFailed);
}
export async function readScopes(signal: AbortSignal) {
  const [groups, pages] = await Promise.all([
    shareApi(groupRoutes.list, signal),
    shareApi(pageRoutes.list, signal),
  ]);
  return { groups, pages };
}

export function readProbes(signal: AbortSignal) {
  return api.request(probeRoutes.list, { signal });
}

export function readIncidents(
  options: MonitoringQuery,
  signal: AbortSignal,
): Promise<MonitoringIncidents> {
  const query = new URLSearchParams({
    days: String(options.days),
    limit: String(options.limit),
    minimumMinutes: String(options.minimumMinutes),
  });
  if (options.groups.length > 0) query.set('groups', JSON.stringify(options.groups));
  if (options.pages.length > 0) query.set('pages', JSON.stringify(options.pages));
  return api
    .request(monitoring.incidents, { query: Object.fromEntries(query), signal })
    .catch(sourceFailed);
}

export function readMaintenance(
  query: MonitoringMaintenanceQuery,
  signal: AbortSignal,
): Promise<MonitoringMaintenance> {
  const params = new URLSearchParams({ days: String(query.days), limit: String(query.limit) });
  if (query.groups.length > 0) params.set('groups', JSON.stringify(query.groups));
  if (query.pages.length > 0) params.set('pages', JSON.stringify(query.pages));
  return api
    .request(monitoring.maintenance, { query: Object.fromEntries(params), signal })
    .catch(sourceFailed);
}

export async function readProblems(query: MonitoringProblemsQuery, signal: AbortSignal) {
  const params = new URLSearchParams({
    limit: String(query.limit),
    includeDegraded: String(query.includeDegraded),
  });
  if (query.groups.length > 0 || query.pages.length > 0) {
    const scopes = await readScopes(signal);
    for (const key of ['groups', 'pages'] as const) {
      if (query[key].length === 0) continue;
      const ids = scopes[key]
        .filter((item) => query[key].includes(item.name))
        .map((item) => item.id);
      params.set(key, ids.length > 0 ? ids.join(',') : '0');
    }
  }
  return api
    .request(monitoring.problems, { query: Object.fromEntries(params), signal })
    .catch(sourceFailed);
}

export function readAvailability(
  query: MonitoringAvailabilityQuery,
  signal: AbortSignal,
): Promise<MonitoringAvailability> {
  const params = new URLSearchParams({
    target: query.target,
    range: query.range,
  });
  return api
    .request(monitoring.availability, { query: Object.fromEntries(params), signal })
    .catch(sourceFailed);
}

export function readCertificates(
  query: { pages: string[]; groups: string[] },
  signal: AbortSignal,
): Promise<MonitoringCertificates> {
  const params = new URLSearchParams({
    limit: '5',
    pages: JSON.stringify(query.pages),
    groups: JSON.stringify(query.groups),
  });
  return api
    .request(monitoring.certificates, { query: Object.fromEntries(params), signal })
    .catch(sourceFailed);
}

export async function readTargets(signal: AbortSignal): Promise<MonitoringTargetOption[]> {
  const [services, probes, heartbeats] = await Promise.all([
    api.request(serviceRoutes.list, { signal }),
    api.request(probeRoutes.list, { signal }),
    api.request(heartbeatRoutes.list, { signal }),
  ]);
  const seen = new Set<string>();
  const items: MonitoringTargetOption[] = [];
  for (const service of services) {
    if (!seen.has(service.name)) {
      seen.add(service.name);
      items.push({ name: service.name, isService: true });
    }
  }
  for (const probe of probes) {
    if (!seen.has(probe.name)) {
      seen.add(probe.name);
      items.push({ name: probe.name, isService: false });
    }
  }
  for (const heartbeat of heartbeats) {
    if (!seen.has(heartbeat.name)) {
      seen.add(heartbeat.name);
      items.push({ name: heartbeat.name, isService: false, isHeartbeat: true });
    }
  }
  return items.sort((a, b) => a.name.localeCompare(b.name));
}

export function readLatency(query: { target: string; range: string }, signal: AbortSignal) {
  return api.request(monitoring.latency, { query, signal }).catch(sourceFailed);
}
export function readServiceTargets(signal: AbortSignal) {
  return api.request(monitoring.serviceTargets, { query: {}, signal }).catch(sourceFailed);
}
