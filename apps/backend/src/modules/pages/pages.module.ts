import type { FastifyInstance } from 'fastify';
import type { AuditLog } from '../../core/audit.js';
import type { EventBus } from '../../core/events.js';
import { createDockerStateReader, resolveWidgetSource } from './host-widget-sources.js';
import { registerPageWidgetRoutes } from './page-widgets.routes.js';
import { createPages } from './pages.js';
import { registerPageRoutes } from './pages.routes.js';
import { registerSummaryLayoutRoutes } from './summary-layouts.routes.js';
import {
  heartbeatRosterForWidgets,
  registerWidgetMonitoringRoutes,
} from './widget-monitoring.routes.js';
import {
  registerWidgetSourceRoutes,
  type IntegrationWidgetQuery,
} from './widget-sources.routes.js';

type MonitoringRoutes = Parameters<typeof registerWidgetMonitoringRoutes>;

export type PagesModuleDependencies = {
  sqlite: Parameters<typeof registerSummaryLayoutRoutes>[1];
  auth: Parameters<typeof registerPageRoutes>[2];
  audit: AuditLog;
  events: EventBus;
  monitoringSource: MonitoringRoutes[2];
  serviceMonitor: MonitoringRoutes[3];
  incidents: MonitoringRoutes[4];
  measurement: MonitoringRoutes[5];
  degradedSince: NonNullable<MonitoringRoutes[6]>;
  monitoringTrust: { read(): { trust?: { hash: string } | null } };
  observations: NonNullable<MonitoringRoutes[8]>;
  readDockerState: Parameters<typeof createDockerStateReader>[0];
  readIntegration: IntegrationWidgetQuery;
};

/** Pages, their widgets and summary layouts, and the sources widgets read. */
export function registerPagesModule(app: FastifyInstance, deps: PagesModuleDependencies) {
  const { sqlite, auth, audit } = deps;
  registerPageRoutes(app, createPages(sqlite), auth, audit);
  registerPageWidgetRoutes(app, sqlite);
  registerSummaryLayoutRoutes(app, sqlite);
  registerWidgetMonitoringRoutes(
    app,
    sqlite,
    deps.monitoringSource,
    deps.serviceMonitor,
    deps.incidents,
    deps.measurement,
    deps.degradedSince,
    () => deps.monitoringTrust.read().trust?.hash,
    deps.observations,
    heartbeatRosterForWidgets(sqlite),
  );
  const widgetSourceCache = registerWidgetSourceRoutes(
    app,
    undefined,
    Date.now,
    resolveWidgetSource(createDockerStateReader(deps.readDockerState)),
    deps.readIntegration,
  );
  deps.events.subscribe('connection.changed', ({ connectionId }) =>
    widgetSourceCache.invalidateIntegration(connectionId),
  );
}
