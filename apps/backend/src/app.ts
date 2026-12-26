import { randomUUID } from 'node:crypto';
import Fastify, { type FastifyBaseLogger, type FastifyServerOptions } from 'fastify';
import { z } from 'zod';
import { createDatabase, getSqliteHandle } from '@homora/db';
import { createVault } from './core/vault.js';
import { health } from '@homora/contracts';
import { errorBody, registerRoute, sendSanitizedError } from './core/http/index.js';
import { buildInfo } from './core/logger.js';
import { RequestLog } from './core/request-logging.js';
import { setSecurityHeaders } from './core/http/security-headers.js';
import { installAccessGuard } from './core/auth-guard.js';
import { createRuntime, monitorHealthStatus } from './runtime.js';
import { registerAgentsModule } from './modules/agents/index.js';
import {
  appearanceTransferSections,
  registerAppearanceModule,
} from './modules/appearance/index.js';
import { type createAuth, type OidcConfig, registerAuthModule } from './modules/auth/index.js';
import { registerDevicesModule } from './modules/devices/index.js';
import {
  createDockerState,
  type DockerSource,
  registerDiscoveryModule,
} from './modules/discovery/index.js';
import {
  createCapacityCollector,
  createCapacityTransfer,
  createCapacityDeliveryWorker,
  ingestAgentCapacity,
  registerCapacityRoutes,
  retireCapacitySource,
} from './modules/capacity/index.js';
import { registerIntegrationsModule } from './modules/integrations/index.js';
import { registerIconsModule } from './modules/icons/index.js';
import { registerTrafficModule } from './modules/traffic/index.js';
import { createInventoryTransfer, registerInventoryModule } from './modules/inventory/index.js';
import {
  registerKnowledgeModule,
  createKnowledgeWriter,
  createRunbookTransfer,
} from './modules/knowledge/index.js';
import { registerMonitoringModule } from './modules/monitoring/index.js';
import { pauseRestoredAlerts, registerNotificationsModule } from './modules/notifications/index.js';
import { createOnboarding, registerOnboardingRoutes } from './modules/onboarding/index.js';
import { createPageWidgetStore, registerPagesModule } from './modules/pages/index.js';
import { registerReleaseNoteRoutes } from './modules/releases/index.js';
import { registerRestoreRoutes } from './modules/restore/index.js';
import { registerServicesModule } from './modules/services/index.js';
import {
  createWeatherService,
  createWidgetReading,
  registerWeatherRoutes,
} from './modules/weather/index.js';

export const HEALTH_PATH = health.path;
const migrationCountRow = z.object({ n: z.number() }).strict();
import {
  createTelemetry,
  parseTelemetryConfig,
  registerTelemetryModule,
  type Telemetry,
} from './modules/telemetry/index.js';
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
   * Restrict trust to proxy addresses whose forwarded headers are safe.
   */
  options: {
    trustProxy?: boolean | string[];
    alertRestoreMode?: boolean;
    /** Replaces which kinds of connection report individual devices; only tests set it. */
    collectsDevices?: (connectionType: string) => boolean;
    alertRetention?: import('./modules/notifications/index.js').AlertRetentionPolicy;
    apiPort?: number;
    backgroundPath?: string;
    assetsPath?: string;
    /** The live database file; its folder is where backup copies are rehearsed from. */
    databasePath?: string;
    developmentMocks?: boolean;
    /** The OIDC provider defined by the environment, if any (ADR 0032). */
    oidc?: OidcConfig;
    /** Where a provider redirects back to; needed to configure one in the interface. */
    oidcRedirectOrigin?: string;
    /** Lets tests save a provider served over HTTP on loopback; never set by the server. */
    oidcAllowLoopbackHttp?: boolean;
    /** Process logger (see `createLogger`). Without one the application logs nothing, as in tests. */
    logger?: FastifyBaseLogger;
    /** Opt-in error reports (ADR 0069). Without one nothing can be sent. */
    telemetry?: Telemetry;
  } = {},
) {
  const serverOptions: FastifyServerOptions = {
    bodyLimit: 100_000,
    // Unique across restarts, so an id quoted from a response finds exactly one line.
    genReqId: () => randomUUID(),
    trustProxy: options.trustProxy ?? false,
    ...(options.logger
      ? {
          loggerInstance: options.logger,
          logController: new RequestLog(),
        }
      : {}),
  };
  const app = Fastify(serverOptions);
  const log = app.log;
  const startedAt = Date.now();
  if (options.alertRestoreMode) pauseRestoredAlerts(getSqliteHandle(db), startedAt);
  const runtime = createRuntime(db, vault, log, options.alertRetention);
  const { sqlite, audit, serviceMonitor } = runtime;
  const allowedOrigins = new Set([
    `http://127.0.0.1:${webPort}`,
    `http://localhost:${webPort}`,
    ...configuredOrigins,
  ]);
  app.addHook('onRequest', async (request, reply) => {
    setSecurityHeaders(
      reply.header('Cache-Control', 'no-store').header('X-Request-Id', request.id),
    );
  });
  // Installed before the first route: a route without a declared access policy fails startup.
  installAccessGuard(app, {
    allowedOrigins,
    hasSession: async (request) => (await auth.session(request.headers)) !== null,
  });
  const stop = runtime.start();
  app.addHook('onClose', stop);

  const developmentMocks = options.developmentMocks === true;
  const build = buildInfo();
  registerRoute(app, health, ({ reply }) => {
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
  app.get('/', { config: { access: 'public' } }, async (_req, reply) =>
    reply.redirect(`http://localhost:${webPort}/`),
  );

  const shared = { ...runtime, db, auth, vault, log, developmentMocks };
  registerReleaseNoteRoutes(app, { developmentMocks });
  registerTelemetryModule(
    app,
    options.telemetry ?? createTelemetry(sqlite, parseTelemetryConfig({})),
  );
  registerAuthModule(app, {
    ...shared,
    webPort,
    oidc: options.oidc,
    oidcRedirectOrigin: options.oidcRedirectOrigin,
    oidcAllowLoopbackHttp: options.oidcAllowLoopbackHttp,
  });
  const connections = registerIntegrationsModule(app, shared);
  registerCapacityRoutes(app, sqlite, auth);
  runtime.events.subscribe('connection.changed', ({ connectionId }) =>
    retireCapacitySource(
      sqlite,
      'integration-host',
      String(connectionId),
      'source-changed',
      Date.now(),
    ),
  );
  runtime.events.subscribe('connection.deleted', ({ connectionId }) =>
    retireCapacitySource(
      sqlite,
      'integration-host',
      String(connectionId),
      'source-removed',
      Date.now(),
    ),
  );
  const capacityCollector = createCapacityCollector(sqlite, (id) => connections.inventoryData(id));
  const capacityDelivery = createCapacityDeliveryWorker(sqlite, runtime.notifications.sendCapacity);
  app.addHook('onReady', () => {
    capacityCollector.start(() => log.warn('Capacity collection failed.'));
    capacityDelivery.start(() => log.warn('Capacity notification processing failed.'));
    return Promise.resolve();
  });
  app.addHook('onClose', async () => {
    capacityCollector.stop();
    await capacityDelivery.stop();
  });
  const dockerState = createDockerState(sqlite, dockerSource);
  registerAgentsModule(app, {
    ...shared,
    connections,
    dockerSource,
    allowedOrigins,
    apiPort: options.apiPort ?? 3000,
  });
  registerNotificationsModule(app, shared);
  registerOnboardingRoutes(app, createOnboarding(sqlite));
  const weather = createWeatherService(sqlite, vault);
  registerAppearanceModule(app, {
    ...shared,
    backgroundPath: options.backgroundPath,
    assetsPath: options.assetsPath,
    weather: createWidgetReading(weather, createPageWidgetStore(sqlite).get),
  });
  registerIconsModule(app, {
    ...shared,
    directory: options.assetsPath ?? (options.backgroundPath && `${options.backgroundPath}.assets`),
  });
  registerRestoreRoutes(app, { databasePath: options.databasePath });
  registerMonitoringModule(app, shared);
  registerKnowledgeModule(app, shared);
  registerInventoryModule(app, {
    ...shared,
    connections,
    events: runtime.events,
    collectsDevices: options.collectsDevices ?? connections.collectsNetworkClients,
    readNetworkClients: connections.networkClients,
    restored: options.alertRestoreMode,
  });
  registerTrafficModule(app, {
    ...shared,
    events: runtime.events,
    collectsTraffic: connections.collectsNetworkCounters,
    readNetworkCounters: connections.networkCounters,
  });
  registerPagesModule(app, {
    ...shared,
    readDockerState: dockerState.read,
    readIntegration: (id, operation, params) => connections.widgetQuery(id, operation, params),
  });
  const capacityTransfer = createCapacityTransfer(sqlite);
  registerServicesModule(app, {
    ...shared,
    connections,
    capacityTransfer,
    inventoryTransfer: createInventoryTransfer(sqlite),
    runbookTransfer: {
      transfer: createRunbookTransfer(sqlite),
      writer: createKnowledgeWriter(auth, audit),
    },
    exportedSettings: [
      ...appearanceTransferSections(runtime.appearance, runtime.customCss),
      { key: 'capacity', read: capacityTransfer.read },
      { key: 'heartbeats', read: () => runtime.heartbeatConfig.export() },
    ],
  });
  registerDiscoveryModule(app, {
    ...shared,
    monitor: serviceMonitor,
    dockerSource,
    state: dockerState,
    agentCapacity: (token, body) => ingestAgentCapacity(sqlite, token, body, Date.now()),
  });
  registerWeatherRoutes(app, weather, auth, audit);
  registerDevicesModule(app, {
    ...shared,
    hostSources: {
      listConnections: () => connections.listConnections(),
      inventory: (id) => connections.inventoryData(id),
      links: () => runtime.configuration.listHosts(),
      dockerEnabled: () => {
        const { local, sources } = dockerState.settings();
        return local.enabled || sources.length > 0;
      },
      readDocker: dockerState.read,
    },
  });

  app.setErrorHandler(sendSanitizedError);
  app.setNotFoundHandler((_request, reply) => reply.code(404).send(errorBody('not-found')));
  return app;
}
