import { registerWidgetMonitoringRoutes } from './routes/widget-monitoring.js';
import { registerWidgetSourceRoutes } from './routes/widget-sources.js';
import { createDockerStateReader, resolveWidgetSource } from './pages/index.js';
import { registerPageWidgetRoutes } from './routes/page-widgets.js';
import { registerSummaryLayoutRoutes } from './routes/summary-layouts.js';
import Fastify, { LogController, type FastifyBaseLogger, type FastifyServerOptions } from 'fastify';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { createAuth } from './auth/index.js';
import { createVault } from './vault.js';
import {
  createDegradedSince,
  createServiceMonitor,
  startServiceMonitor,
  createObservationStore,
  createIncidentStore,
  AGENT_SILENT,
  createMeasurers,
  createRollupStore,
  createMaintenanceStore,
  createMonitoringSource,
  createIncidentUpdateStore,
} from './monitoring/index.js';
import type { Incident, IncidentUpdate } from '@homora/shared';
import { registerIncidentUpdateRoutes } from './routes/incident-updates.js';
import { registerConnectionRoutes } from './routes/connections.js';
import { createProposalService } from './proposals/index.js';
import { integrationRegistry } from './integrations/integration-registry.js';
import { createServiceConfiguration } from './services/index.js';
import { registerAuthRoutes } from './routes/auth.js';
import { registerOidcRoutes } from './routes/oidc.js';
import { registerOidcSettingsRoutes } from './routes/oidc-settings.js';
import { createOidcManager } from './auth/index.js';
import type { OidcConfig } from './auth/index.js';
import { registerAccountRoutes } from './routes/account.js';
import { createAuditLog, SYSTEM_ACTOR } from './audit.js';
import { registerAgentProposalRoutes } from './routes/agent-proposals.js';
import type { DockerSource } from './discovery/index.js';
import { registerDiscoveryRoutes } from './routes/discovery.js';
import { registerConfigTransferRoutes } from './routes/config-transfer.js';
import { registerServiceConfigurationRoutes } from './routes/service-configuration.js';
import { errorBody, sendSanitizedError } from './api-error.js';
import { buildInfo, isQuietRequest } from './logger.js';
import { createServiceAttention } from './services/index.js';
import { createTagStore } from './services/index.js';
import { registerServiceTagRoutes } from './routes/service-tags.js';
import { registerServiceLinkTypeRoutes } from './routes/service-link-types.js';
import { registerServiceMaintenanceRoutes } from './routes/service-maintenance.js';
import { createAgentChecks, createDockerPush, createDockerState } from './discovery/index.js';
import { registerDockerPushRoutes } from './routes/docker-push.js';
import { registerRestRoutes } from './rest/routes.js';
import { registerMcpHttp } from './mcp/http.js';
import { setSecurityHeaders } from './security-headers.js';
import { createPublicStatus } from './public-status.js';
import { PUBLIC_STATUS_PATH, registerPublicStatusRoutes } from './routes/public-status.js';
import { registerServiceIncidentRoutes } from './routes/service-incidents.js';
import { registerIncidentInvestigationRoutes } from './routes/incident-investigation.js';
import { registerOperationalSummaryRoutes } from './routes/operational-summary.js';
import { registerMonitoringCoverageRoutes } from './routes/monitoring-coverage.js';
import { createNotifications } from './notifications/index.js';
import { createInbox } from './inbox.js';
import { registerInboxRoutes } from './routes/inbox.js';
import { registerHostSuggestionRoutes } from './routes/host-suggestions.js';
import { registerResourceLinkRoutes } from './routes/resource-links.js';
import { registerServiceDependencyRoutes } from './routes/service-dependencies.js';
import { createCustomCss } from './appearance/index.js';
import { registerCustomCssRoutes } from './routes/custom-css.js';
import { createPages } from './pages/index.js';
import { registerPageRoutes } from './routes/pages.js';
import { registerProbeRoutes } from './routes/probes.js';
import { createProbeStore } from './probes.js';
import { createAppearance } from './appearance/index.js';
import { createBackgroundStore } from './appearance/index.js';
import { createReleaseNotes } from './release-notes.js';
import { DEMO_RELEASE_FEED } from './release-notes-demo.js';
import { registerAppearanceRoutes } from './routes/appearance.js';
import { registerNotificationRoutes } from './routes/notifications.js';
import { createMonitoringTrustStore } from './monitoring/index.js';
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
/** Machine routes: they check a source token and refuse a browser `Origin` themselves. */
const DOCKER_AGENT_PATHS = new Set([
  '/docker-push/inventory',
  '/docker-push/state',
  '/docker-push/checks',
]);
/** The monitor ticks every 10 seconds; this many without a finished cycle means it stopped. */
const MONITOR_STALE_MS = 120_000;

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
  const sqlite = getSqliteHandle(db);
  const configuration = createServiceConfiguration(sqlite);
  const monitoringTrust = createMonitoringTrustStore(sqlite);
  const audit = createAuditLog(sqlite, Date.now, log);
  const appearance = createAppearance(sqlite);
  const customCss = createCustomCss(sqlite);
  let invalidateDeletedConnection = (_id: number) => {};
  // Bound once the incident update store exists, below.
  const late: { announceResolvedIncident?: (serviceId: number, incidentId: number) => void } = {};
  const proposals = createProposalService(
    sqlite,
    configuration,
    (id) => invalidateDeletedConnection(id),
    (serviceId, incidentId) => late.announceResolvedIncident?.(serviceId, incidentId),
  );
  const rollup = createRollupStore(sqlite);
  const observations = createObservationStore(sqlite, rollup);
  const notifications = createNotifications(sqlite, vault, log);
  const inbox = createInbox(sqlite);
  inbox.prune();
  const incidents = createIncidentStore(sqlite, (transition) => {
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
  });
  const agentChecks = createAgentChecks(sqlite);
  const measurement = createMeasurers(
    sqlite,
    (transition) => {
      const { incident } = transition;
      log.warn(
        {
          measurementIncident: incident.id,
          reason: incident.reason,
          failing: incident.failing,
          measured: incident.measured,
          ...(incident.sourceId ? { source: incident.sourceId } : {}),
        },
        transition.kind === 'down'
          ? 'monitoring cannot measure: service failures are held back'
          : 'monitoring measures again',
      );
      try {
        inbox.recordMeasurement(transition);
      } catch (error) {
        log.error({ err: error }, 'could not record the measurement failure in the inbox');
      }
      audit.record({
        actor: SYSTEM_ACTOR,
        action: 'monitoring-measurement',
        result: transition.kind === 'down' ? 'failed' : 'ok',
        detail: `${incident.sourceId ? `${incident.sourceId}:` : ''}${incident.reason}:${incident.failing}/${incident.measured}`,
      });
      // An agent's silence is the one measurement event sent to the channels (ADR 0045).
      if (incident.reason === AGENT_SILENT)
        try {
          notifications.publishAgentSilence(
            transition.kind,
            transition.agentName ?? '',
            incident.measured,
            transition.at,
          );
        } catch (error) {
          log.error({ err: error }, 'could not queue the agent silence notification');
        }
    },
    () => agentChecks.measurers(),
  );
  const maintenance = createMaintenanceStore(sqlite);
  const tagStore = createTagStore(sqlite);
  // An old backend process may have stopped without clearing its last observation.
  observations.clear();
  const monitoringSource = createMonitoringSource(sqlite);
  const degradedSince = createDegradedSince(sqlite);
  const serviceMonitor = createServiceMonitor(
    async () => monitoringSource.list(),
    undefined,
    undefined,
    (rows, states) => {
      // Each step is isolated: a failure in one must not stop the others, but it is never silent.
      try {
        observations.publish(rows, states);
      } catch (error) {
        log.error({ err: error }, 'could not publish service observations');
      }
      // What the monitor measured is kept as it is, but a failure that is the measurer's must not
      // become alerts or incidents of the services: those two see the masked states.
      let judged = states;
      try {
        measurement.observe(rows, states);
        judged = measurement.mask(states);
      } catch (error) {
        log.error({ err: error }, 'could not evaluate whether monitoring can measure');
      }
      try {
        degradedSince.observe(rows, judged);
      } catch (error) {
        log.error({ err: error }, 'could not track observed latency degradation');
      }
      try {
        notifications.publish(rows, judged);
      } catch (error) {
        log.error({ err: error }, 'could not queue status notifications');
      }
      try {
        incidents.observe(rows, judged);
      } catch (error) {
        log.error({ err: error }, 'could not update incidents');
      }
    },
    (at) => {
      try {
        return new Set(maintenance.active(at).keys());
      } catch (error) {
        log.error({ err: error }, 'could not read maintenance windows; checking every service');
        return new Set<number>();
      }
    },
    () => {
      try {
        return monitoringTrust.read().trust;
      } catch (error) {
        log.error({ err: error }, 'could not read the monitoring trust bundle');
        return null;
      }
    },
    log,
    () => agentChecks.readings(),
  );
  registerMonitoringTrustRoutes(app, monitoringTrust, serviceMonitor, auth, audit);
  try {
    rollup.backfill();
  } catch (error) {
    // The long-range charts stay empty; checks keep working.
    log.error({ err: error }, 'could not backfill the uptime rollup');
  }
  const publicStatus = createPublicStatus(sqlite, observations, measurement);
  try {
    incidents.rebuildFromHistory(monitoringSource.list());
  } catch (error) {
    // Incidents are auxiliary: the dashboard stays usable without them.
    log.error({ err: error }, 'could not rebuild incidents from history');
  }
  const stopServiceMonitor = startServiceMonitor(serviceMonitor);
  app.addHook('onClose', async () => {
    stopServiceMonitor();
    await notifications.stop();
  });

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
      schemaVersion = Number(
        (sqlite.prepare('SELECT COUNT(*) AS n FROM __drizzle_migrations').get() as { n: number }).n,
      );
    } catch (error) {
      database = 'error';
      log.error({ err: error }, 'health check: database is not readable');
    }
    const { lastCycleAt } = serviceMonitor.health();
    const age = lastCycleAt === null ? null : Date.now() - lastCycleAt;
    const monitor =
      age === null
        ? Date.now() - startedAt > MONITOR_STALE_MS
          ? 'stalled'
          : 'starting'
        : age > MONITOR_STALE_MS
          ? 'stalled'
          : 'ok';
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
  invalidateDeletedConnection = connections.invalidateConnection;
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
  late.announceResolvedIncident = (serviceId, incidentId) => {
    incidentChanged();
    const incident = incidentUpdates.findIncident(serviceId, incidentId);
    // Only a `resolved` update closes a reported incident, so the first one is the one that did.
    const closing = incidentUpdates
      .list(serviceId, incidentId)
      ?.find((update) => update.phase === 'resolved');
    if (incident && closing) announceReport('reported-resolved', incident, closing);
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
      status: async () =>
        deviceStatus({
          hosts: await deviceHosts.available(),
          services: configuration.listServices(),
          groups: configuration.listGroups(),
          pages: configuration.listPages(),
          states: measurement.present(serviceMonitor.snapshot()),
          incidents: incidents.open(),
          settings: incidents.settings(),
          pins: { ids: attention.pinnedIds(), order: attention.pinnedOrder() },
        }),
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
