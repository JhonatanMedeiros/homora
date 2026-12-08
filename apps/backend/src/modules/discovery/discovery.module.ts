import type { FastifyInstance } from 'fastify';
import type { DatabaseSync } from 'node:sqlite';
import { registerDiscoveryRoutes } from './discovery.routes.js';
import { registerDockerPushRoutes } from './docker-push.routes.js';
import type { DockerSource } from './local.js';
import { createDockerPush } from './push.js';
import type { DiscoveryRouteDependencies } from './route-dependencies.js';

export type DiscoveryModuleDependencies = Omit<DiscoveryRouteDependencies, 'push'> & {
  sqlite: DatabaseSync;
  dockerSource?: DockerSource;
};

/** Docker discovery from the local socket and from remote agents. */
export function registerDiscoveryModule(app: FastifyInstance, deps: DiscoveryModuleDependencies) {
  const { configuration, monitor } = deps;
  registerDiscoveryRoutes(app, configuration, monitor, deps.dockerSource);
  registerDockerPushRoutes(
    app,
    createDockerPush(deps.sqlite),
    configuration,
    monitor,
    deps.auth,
    deps.state,
    deps.agentChecks,
    deps.agentCapacity,
  );
}
