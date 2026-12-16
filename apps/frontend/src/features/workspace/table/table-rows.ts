import type { Incident, MonitorSettings, Service, UptimeSummary } from '@homora/shared';
import type { ServiceStatus } from '@/lib/services';
import { describeStatus, type StatusView } from '@/lib/status-text';
import type { TableValues } from './table-model';

export type TableRowData = TableValues & { service: Service; view: StatusView };

export type TableSources = {
  statuses: Record<number, ServiceStatus>;
  blockedIds: Set<number>;
  uptime: Record<number, UptimeSummary>;
  monitorSettings?: Record<number, MonitorSettings>;
  incidents?: Record<number, Incident>;
  maintenanceUntil?: Record<number, number>;
};

/** One row per service from what the Home already read; nothing is requested per row. */
export function tableRow(service: Service, sources: TableSources): TableRowData {
  const status = sources.statuses[service.id];
  const view = describeStatus(status, sources.blockedIds.has(service.id), {
    monitor: sources.monitorSettings?.[service.id],
    downSince: sources.incidents?.[service.id]?.startedAt,
    checkType: service.checkType,
    maintenanceUntil: sources.maintenanceUntil?.[service.id],
  });
  return {
    id: service.id,
    name: service.name,
    group: service.category,
    service,
    view,
    latency: typeof status?.latencyMs === 'number' ? status.latencyMs : null,
    uptime: sources.uptime[service.id]?.uptimePct ?? null,
    lastCheck: status?.lastAttempt ? Date.parse(status.lastAttempt) : null,
  };
}
