import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { createDatabase, getSqliteHandle, MigrationHistoryError } from '@homora/db';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { createDockerSource } from './modules/discovery/index.js';
import { createAuth, loadSessionSecret } from './modules/auth/index.js';
import { createVault } from './core/vault.js';
import {
  createTelemetry,
  parseTelemetryConfig,
  type Telemetry,
} from './modules/telemetry/index.js';
import { migrateLegacyConnectionsAtStartup } from './modules/integrations/index.js';
import { createShutdownHandler, installFatalErrorHandlers } from './shutdown.js';
import { buildInfo, createLogger } from './core/logger.js';
const config = loadConfig();
// One logger for the whole process, available before the application exists so that startup
// problems (migrations, configuration) are logged too.
const log = createLogger({ level: config.logLevel });
const build = buildInfo();
if (config.trustProxy === true && config.bindHost !== '127.0.0.1')
  log.warn(
    'HOMORA_TRUST_PROXY=true allows any client to set its own address; configure the proxy address instead.',
  );
// Replaced once the application exists; before that there is nothing to drain.
let closeApp: () => Promise<void> = async () => {};
const shutdown = createShutdownHandler({
  close: () => closeApp(),
  exit: (code) => process.exit(code),
  log: (message) => log.info(message),
});
// Set once the database is open; a failure before that is only logged.
const reporting: { telemetry?: Telemetry } = {};
installFatalErrorHandlers({
  logFatal: (error, event) => {
    log.fatal({ err: error, event }, 'unrecoverable error');
    reporting.telemetry?.capture(error);
  },
  shutdown: (signal, code) => shutdown(signal, code),
});
for (const signal of ['SIGTERM', 'SIGINT'] as const)
  process.once(signal, () => void shutdown(signal));
await mkdir(dirname(config.databasePath), { recursive: true });
let database: ReturnType<typeof createDatabase>;
try {
  database = createDatabase(config.databasePath);
} catch (error) {
  if (error instanceof MigrationHistoryError)
    log.fatal(
      { err: error, databasePath: config.databasePath, ...error.details, version: build.version },
      error.details.reason === 'schema-ahead'
        ? 'database was written by a newer Homora build; refusing to start'
        : 'database migration history differs from this build; refusing to start',
    );
  else log.fatal({ err: error, databasePath: config.databasePath }, 'database migration failed');
  process.exit(1);
}
log.info(
  {
    migrations: database.migrations,
    databasePath: config.databasePath,
  },
  database.migrations.appliedNow > 0
    ? `applied ${database.migrations.appliedNow} database migration(s)`
    : 'database schema is up to date',
);
// After `loadConfig`, which reads the .env file.
const telemetry = createTelemetry(getSqliteHandle(database.db), parseTelemetryConfig(process.env), {
  version: build.version,
});
reporting.telemetry = telemetry;
const vault = createVault(config.databasePath);
migrateLegacyConnectionsAtStartup(database.db, vault);
const app = createApp(
  database.db,
  config.webPort,
  createAuth({
    sqlite: getSqliteHandle(database.db),
    secret: loadSessionSecret(`${config.databasePath}.session-secret`, config.sessionSecret),
    webPort: config.webPort,
    allowedOrigins: config.allowedOrigins,
    passkeyRpId: config.passkeyRpId,
    oidc: config.oidc,
  }),
  vault,
  config.allowedOrigins,
  config.dockerHost ? createDockerSource(config.dockerHost) : undefined,
  {
    trustProxy: config.trustProxy,
    alertRestoreMode: config.alertRestoreMode,
    alertRetention: config.alertRetention,
    oidc: config.oidc,
    oidcRedirectOrigin: config.oidcRedirectOrigin,
    developmentMocks: config.developmentMocks,
    apiPort: config.apiPort,
    // Next to the database, so a backup of the database can take the pictures along.
    databasePath: config.databasePath,
    backgroundPath: `${config.databasePath}.background`,
    assetsPath: `${config.databasePath}.assets`,
    logger: log,
    telemetry,
  },
);
// Planner statistics drift as history grows and is pruned; refreshing them hourly costs little.
const optimizer = setInterval(() => {
  try {
    database.optimize();
  } catch (error) {
    log.warn({ err: error }, 'database optimize failed');
  }
}, 60 * 60_000);
optimizer.unref();
app.addHook('onClose', async () => {
  clearInterval(optimizer);
  database.close();
});
await app.listen({ port: config.apiPort, host: config.bindHost });
closeApp = () => app.close();
log.info(
  {
    version: build.version,
    commit: build.commit,
    bun: process.versions.bun,
    node: process.version,
    bindHost: config.bindHost,
    apiPort: config.apiPort,
    webPort: config.webPort,
    databasePath: config.databasePath,
    logLevel: config.logLevel,
    schemaMigrations: database.migrations.known,
    flags: {
      docker: config.dockerHost !== undefined,
      trustProxy: config.trustProxy === true ? 'all' : config.trustProxy === false ? 'off' : 'list',
      oidc: config.oidc !== undefined,
      developmentMocks: config.developmentMocks,
      allowedOrigins: config.allowedOrigins.length,
      customSessionSecret: config.sessionSecret !== undefined,
    },
  },
  `Homora API listening on port ${config.apiPort}. Access Homora at http://localhost:${config.webPort}`,
);
