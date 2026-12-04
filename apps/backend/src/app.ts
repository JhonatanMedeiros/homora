import { registerWidgetMonitoringRoutes } from './routes/widget-monitoring.js';
import { registerWidgetSourceRoutes } from './routes/widget-sources.js';
import { createDockerStateReader, resolveWidgetSource } from './pages/index.js';
import { registerPageWidgetRoutes } from './routes/page-widgets.js';
import { registerSummaryLayoutRoutes } from './routes/summary-layouts.js';
import Fastify, { LogController, type FastifyBaseLogger, type FastifyServerOptions } from 'fastify';
import { z } from 'zod';
import { createDatabase } from '@homora/db';
import { createAuth } from './auth/index.js';
import { createVault } from './vault.js';
import { createIncidentUpdateStore, createProbeStore } from './monitoring/index.js';
import { createRuntime, monitorHealthStatus } from './runtime.js';
import type { Incident, IncidentUpdate, ServiceStatus } from '@homora/shared';
import { registerIncidentUpdateRoutes } from './routes/incident-updates.js';
import { registerConnectionRoutes } from './routes/connections.js';
import { integrationRegistry } from './integrations/integration-registry.js';
import { registerAuthRoutes } from './routes/auth.js';
import { registerOidcRoutes } from './routes/oidc.js';
import { registerOidcSettingsRoutes } from './routes/oidc-settings.js';
import { createOidcManager } from './auth/index.js';
import type { OidcConfig } from './auth/index.js';
import { registerAccountRoutes } from './routes/account.js';

import { registerAgentAutoApprovalRoutes } from './routes/agent-auto-approval.js';
import { registerAgentProposalRoutes } from './routes/agent-proposals.js';
import type { DockerSource } from './discovery/index.js';
import { registerDiscoveryRoutes } from './routes/discovery.js';
import { registerConfigTransferRoutes } from './routes/config-transfer.js';
import { registerServiceConfigurationRoutes } from './routes/service-configuration.js';
import { errorBody, sendSanitizedError } from './api-error.js';
import { buildInfo, isQuietRequest } from './logger.js';
import { createServiceAttention } from './services/index.js';
import { registerServiceTagRoutes } from './routes/service-tags.js';
import { registerServiceLinkTypeRoutes } from './routes/service-link-types.js';
import { registerServiceMaintenanceRoutes } from './routes/service-maintenance.js';
import { createDockerPush, createDockerState } from './discovery/index.js';
import { registerDockerPushRoutes } from './routes/docker-push.js';
import { registerRestRoutes } from './rest/routes.js';
import { registerMcpHttp } from './mcp/http.js';
import { setSecurityHeaders } from './security-headers.js';
import { PUBLIC_STATUS_PATH, registerPublicStatusRoutes } from './routes/public-status.js';
import { registerServiceIncidentRoutes } from './routes/service-incidents.js';
import { registerIncidentInvestigationRoutes } from './routes/incident-investigation.js';
import { registerOperationalSummaryRoutes } from './routes/operational-summary.js';
import { registerMonitoringCoverageRoutes } from './routes/monitoring-coverage.js';
import { registerInboxRoutes } from './routes/inbox.js';
import { createOnboarding } from './onboarding/onboarding.js';
import { registerOnboardingRoutes } from './routes/onboarding.js';
import { registerHostSuggestionRoutes } from './routes/host-suggestions.js';
import { registerResourceLinkRoutes } from './routes/resource-links.js';
import { registerServiceDependencyRoutes } from './routes/service-dependencies.js';
import { registerCustomCssRoutes } from './routes/custom-css.js';
import { createPages } from './pages/index.js';
import { registerPageRoutes } from './routes/pages.js';
import { registerProbeRoutes } from './routes/probes.js';
import { createBackgroundStore } from './appearance/index.js';
import { createReleaseNotes } from './release-notes.js';
import { DEMO_RELEASE_FEED } from './release-notes-demo.js';
import { registerAppearanceRoutes } from './routes/appearance.js';
import { registerNotificationRoutes } from './routes/notifications.js';
import { registerMonitoringTrustRoutes } from './routes/monitoring-trust.js';
import { createWeatherService } from './weather/index.js';
import { registerWeatherRoutes } from './routes/weather.js';
import {
  createDeviceHosts,
  createDeviceStore,
  DEVICE_INCIDENT_LIMIT,
  deviceIncidents,
  deviceServiceDetail,
  deviceStatus,
} from './devices/index.js';
import { registerDeviceRoutes } from './routes/devices.js';
import {
  DEVICE_INCIDENT_DAYS,
  DEVICE_READ_PATHS,
  DEVICE_TIMELINE_LIMIT,
} from '@homora/device-contract';

export const HEALTH_PATH = '/api/health';
const migrationCountRow = z.object({ n: z.number() }).strict();
/** Machine routes: they check a source token and refuse a browser `Origin` themselves. */
const DOCKER_AGENT_PATHS = new Set([
  '/docker-push/inventory',
  '/docker-push/state',
  '/docker-push/checks',
]);

type Database = ReturnType<typeof createDatabase>['db'];

export function createApp(
  db: Database,
  webPort: number,
  auth: ReturnType<typeof createAuth>,
  vault?: ReturnType<typeof createVault>,
  configuredOrigins: readonly string[] = [],
  dockerSource?: DockerSource,
  /**
   * `trustProxy` extracts client IP from `X-Forwarded-For` (used for login rate limiting).
   * Enable only when all traffic traverses a reverse proxy that OVERWRITES this header,
   * such as Compose's nginx; otherwise any client could spoof it.
   */
  options: {
    trustProxy?: boolean;
    apiPort?: number;
    backgroundPath?: string;
    developmentMocks?: boolean;
    /** The OIDC provider defined by the environment, if any (ADR 0032). */
    oidc?: OidcConfig;
    /** Where a provider redirects back to; needed to configure one in the interface. */
    oidcRedirectOrigin?: string;
    /** Lets tests save a provider served over HTTP on loopback; never set by the server. */
    oidcAllowLoopbackHttp?: boolean;
    /** Process logger (see `createLogger`). Without one the application logs nothing, as in tests. */
    logger?: FastifyBaseLogger;
  } = {},
) {
  const serverOptions: FastifyServerOptions = {
    bodyLimit: 100_000,
    trustProxy: options.trustProxy === true,
    ...(options.logger
      ? {
          loggerInstance: options.logger,
          logController: new LogController({ disableRequestLogging: isQuietRequest }),
        }
      : {}),
  };
  const app = Fastify(serverOptions);
  const log = app.log;
  const startedAt = Date.now();
  const {
    sqlite,
    configuration,
    monitoringTrust,
    audit,
    appearance,
    customCss,
    proposals,
    observations,
    notifications,
    inbox,
    incidents,
    measurement,
    maintenance,
    monitorView,
    tagStore,
    monitoringSource,
    degradedSince,
    serviceMonitor,
    publicStatus,
    agentChecks,
    deletedConnection,
    late,
    start,
  } = createRuntime(db, vault, log);
  registerMonitoringTrustRoutes(app, monitoringTrust, serviceMonitor, auth, audit);
  const stop = start();
  app.addHook('onClose', stop);

  const allowedOrigins = new Set([
    `http://127.0.0.1:${webPort}`,
    `http://localhost:${webPort}`,
    ...configuredOrigins,
  ]);
  app.addHook('onRequest', async (request, reply) => {
    setSecurityHeaders(reply.header('Cache-Control', 'no-store'));
    if (
      request.url.split('?')[0] !== '/mcp' &&
      !(request.routeOptions.url ?? request.url.split('?')[0]!).startsWith('/api/v1/') &&
      !DOCKER_AGENT_PATHS.has(request.url.split('?')[0]!) &&
      !['GET', 'HEAD', 'OPTIONS'].includes(request.method) &&
      !allowedOrigins.has(request.headers.origin ?? '')
    )
      return reply.code(403).send(errorBody('origin-not-allowed'));
  });
  app.addHook('onRequest', async (request, reply) => {
    // The path the router matched, not the one received: the router decodes percent-encoding, so
    // the received text (`/%61pi/…`) can differ from the route that will answer. An unmatched
    // request has no route and keeps the received path.
    const path = request.routeOptions.url ?? request.url.split('?')[0]!;
    if (
      path.startsWith('/api/') &&
      !path.startsWith('/api/auth/') &&
      !path.startsWith('/api/v1/') &&
      // The one anonymous exception: exact path, read-only.
      !(request.method === 'GET' && path === PUBLIC_STATUS_PATH) &&
      !(request.method === 'GET' && path === HEALTH_PATH) &&
      // These check the device token themselves instead of the web session.
      !(request.method === 'GET' && DEVICE_READ_PATHS.includes(path)) &&
      !(await auth.session(request.headers))
    )
      return reply.code(401).send(errorBody('auth-required'));
  });

  registerRestRoutes(app, sqlite, proposals, measurement, audit);
  const releaseNotes = createReleaseNotes();
  app.get('/api/release-notes', async (_request, reply) => {
    if (options.developmentMocks === true) return { feed: DEMO_RELEASE_FEED, demo: true };
    const feed = await releaseNotes();
    return feed === null
      ? reply.code(503).send(errorBody('internal-error'))
      : { feed, demo: false };
  });

  const build = buildInfo();
  app.get(HEALTH_PATH, async (_request, reply) => {
    let database: 'ok' | 'error' = 'ok';
    let schemaVersion: number | null = null;
    try {
      schemaVersion = migrationCountRow.parse(
        sqlite.prepare('SELECT COUNT(*) AS n FROM __drizzle_migrations').get(),
      ).n;
    } catch (error) {
      database = 'error';
      log.error({ err: error }, 'health check: database is not readable');
    }
    const { lastCycleAt } = serviceMonitor.health();
    const now = Date.now();
    const age = lastCycleAt === null ? null : now - lastCycleAt;
    const monitor = monitorHealthStatus(lastCycleAt, startedAt, now);
    const healthy = database === 'ok' && monitor !== 'stalled';
    return reply.code(healthy ? 200 : 503).send({
      status: healthy ? 'ok' : 'unhealthy',
      version: build.version,
      commit: build.commit,
      releaseTag: build.releaseTag,
      schemaVersion,
      database,
      monitor: {
        status: monitor,
        lastCycleAgeSeconds: age === null ? null : Math.round(age / 1000),
      },
    });
  });

  app.get('/', async (_req, reply) => reply.redirect(`http://localhost:${webPort}/`));
  const oidc = createOidcManager({
    sqlite,
    vault,
    auth,
    environment: options.oidc,
    redirectOrigin:
      options.oidc?.redirectOrigin ?? options.oidcRedirectOrigin ?? `http://localhost:${webPort}`,
    allowLoopbackHttp: options.oidcAllowLoopbackHttp === true,
    log,
  });
  // Not awaited: startup never waits for the provider.
  app.addHook('onReady', async () => oidc.testInBackground());
  registerAuthRoutes(app, auth, webPort, audit, oidc);
  // A reset on the command line changes the saved provider under a running server.
  app.addHook('onRequest', async (request) => {
    const path = request.routeOptions.url;
    if (path?.startsWith('/api/auth/') || path?.startsWith('/api/account/oidc')) oidc.sync();
  });
  registerOidcRoutes(app, auth, audit, oidc);
  registerOidcSettingsRoutes(app, auth, audit, oidc, {
    allowLoopbackHttp: options.oidcAllowLoopbackHttp === true,
  });
  registerAccountRoutes(app, auth, audit);
  app.get('/api/integrations/catalog', async () => integrationRegistry.describe());
  let invalidateIntegrationWidgetCache = (_id: number) => {};
  const connections = registerConnectionRoutes(
    app,
    db,
    vault,
    options.developmentMocks === true,
    (id) => invalidateIntegrationWidgetCache(id),
  );
  deletedConnection.current = connections.invalidateConnection;
  registerMcpHttp(
    app,
    sqlite,
    proposals,
    vault,
    connections,
    dockerSource,
    allowedOrigins,
    options.apiPort ?? 3000,
  );
  registerNotificationRoutes(app, notifications);
  registerInboxRoutes(app, inbox);
  registerOnboardingRoutes(app, createOnboarding(sqlite));
  registerPageRoutes(app, createPages(sqlite), auth, audit);
  registerPageWidgetRoutes(app, sqlite);
  registerSummaryLayoutRoutes(app, sqlite);
  registerCustomCssRoutes(app, customCss, auth, audit);
  registerAppearanceRoutes(
    app,
    appearance,
    auth,
    audit,
    options.backgroundPath ? createBackgroundStore(options.backgroundPath) : undefined,
  );
  registerAgentProposalRoutes(app, proposals, serviceMonitor, auth, audit);
  registerAgentAutoApprovalRoutes(app, proposals, auth);
  registerPublicStatusRoutes(app, publicStatus, auth, audit);
  registerServiceIncidentRoutes(app, incidents, observations, measurement, auth, audit);
  const incidentUpdates = createIncidentUpdateStore(sqlite);
  /** Opening or resolving a reported incident reaches the notification channels (ADR 0044). */
  const announceReport = (
    kind: 'reported' | 'reported-resolved',
    incident: Incident,
    update: IncidentUpdate,
  ) => {
    const monitor = incidentUpdates.monitorOf(incident.serviceId);
    if (!monitor) return;
    try {
      notifications.announce(
        {
          event: kind,
          service: { id: monitor.id, name: monitor.name, category: monitor.category },
          status: null,
          reason: 'manual',
          httpStatus: null,
          latencyMs: null,
          at: new Date(update.createdAt).toISOString(),
          phase: update.phase,
          message: update.message,
          ...(incident.endedAt === null
            ? {}
            : { outageDurationMs: incident.endedAt - incident.startedAt }),
        },
        monitor.url,
      );
    } catch (error) {
      log.error({ err: error }, 'could not queue incident notifications');
    }
  };
  const incidentChanged = () => {
    incidents.invalidateOverview();
    publicStatus.invalidate();
  };
  late.announceIncidentProposal = ({ kind, serviceId, incidentId }) => {
    incidentChanged();
    if (kind === 'changed') return;
    const incident = incidentUpdates.findIncident(serviceId, incidentId);
    const updates = incidentUpdates.list(serviceId, incidentId) ?? [];
    // A report's first update is the report; only a `resolved` update closes it.
    const update =
      kind === 'reported' ? updates[0] : updates.find((row) => row.phase === 'resolved');
    if (incident && update)
      announceReport(kind === 'reported' ? 'reported' : 'reported-resolved', incident, update);
  };
  registerIncidentUpdateRoutes(app, incidentUpdates, auth, audit, (write) => {
    incidentChanged();
    if (write.kind === 'reported') announceReport('reported', write.incident, write.update);
    if (write.kind === 'resolved')
      announceReport('reported-resolved', write.incident, write.update);
  });
  registerIncidentInvestigationRoutes(app, sqlite);
  registerOperationalSummaryRoutes(app, sqlite);
  registerMonitoringCoverageRoutes(app, sqlite);
  registerWidgetMonitoringRoutes(
    app,
    sqlite,
    monitoringSource,
    serviceMonitor,
    incidents,
    measurement,
    degradedSince,
    () => monitoringTrust.read().trust?.hash,
    observations,
  );
  const dockerState = createDockerState(sqlite, dockerSource);
  const widgetSourceCache = registerWidgetSourceRoutes(
    app,
    undefined,
    Date.now,
    resolveWidgetSource(createDockerStateReader(dockerState.read)),
    (id, operation, params) => connections.widgetQuery(id, operation, params),
  );
  invalidateIntegrationWidgetCache = widgetSourceCache.invalidateIntegration;
  registerServiceMaintenanceRoutes(app, maintenance, serviceMonitor, auth, audit, sqlite);
  registerServiceTagRoutes(app, tagStore);
  const attention = createServiceAttention(sqlite);
  registerServiceConfigurationRoutes(
    app,
    configuration,
    serviceMonitor,
    observations,
    publicStatus,
    auth,
    audit,
    attention,
    measurement,
  );
  registerProbeRoutes(app, createProbeStore(sqlite), serviceMonitor, auth, audit);
  registerServiceLinkTypeRoutes(app, configuration);
  registerHostSuggestionRoutes(
    app,
    sqlite,
    connections,
    configuration,
    options.developmentMocks === true,
  );
  registerServiceDependencyRoutes(app, sqlite, auth, audit);
  registerResourceLinkRoutes(app, sqlite, auth, audit);
  registerConfigTransferRoutes(app, configuration, serviceMonitor, {
    appearance,
    customCss,
  });
  registerDiscoveryRoutes(app, configuration, serviceMonitor, dockerSource);
  registerDockerPushRoutes(
    app,
    createDockerPush(sqlite),
    configuration,
    serviceMonitor,
    auth,
    dockerState,
    agentChecks,
  );
  registerWeatherRoutes(app, createWeatherService(sqlite, vault), auth, audit);

  const deviceHosts = createDeviceHosts(
    {
      listConnections: () => connections.listConnections(),
      inventory: (id) => connections.inventoryData(id),
      links: () => configuration.listHosts(),
      dockerEnabled: () => {
        const { local, sources } = dockerState.settings();
        return local.enabled || sources.length > 0;
      },
      readDocker: dockerState.read,
    },
    log,
  );
  registerDeviceRoutes(
    app,
    createDeviceStore(sqlite),
    {
      hosts: () => deviceHosts.read(),
      status: async () => {
        const pictured = monitorView.list({
          audience: 'device',
          states: measurement.present(serviceMonitor.snapshot()),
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
          services: configuration.listServices(),
          groups: configuration.listGroups(),
          pages: configuration.listPages(),
          states,
          incidents: open,
          settings: incidents.settings(),
          degraded,
          pins: { ids: attention.pinnedIds(), order: attention.pinnedOrder() },
        });
      },
      incidents: () => {
        const now = Date.now();
        return deviceIncidents(
          {
            services: configuration.listServices(),
            incidents: incidents.ofCardsSince(
              now - DEVICE_INCIDENT_DAYS * 24 * 3_600_000,
              DEVICE_TIMELINE_LIMIT + 1,
            ),
            maintenance: maintenance.upcoming(now),
          },
          now,
        );
      },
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
    },
    auth,
    audit,
  );

  app.setErrorHandler(sendSanitizedError);
  app.setNotFoundHandler((_request, reply) => reply.code(404).send(errorBody('not-found')));
  return app;
}
