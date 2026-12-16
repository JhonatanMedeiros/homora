import type { FastifyInstance } from 'fastify';
import type { MonitoringModuleDependencies } from '../monitoring.module.js';
import type { createHeartbeatConfig } from '../heartbeat-config/index.js';
import type { createHeartbeatEngine } from '../heartbeat-scheduling/index.js';

export type HeartbeatModuleServices = {
  heartbeatConfig: ReturnType<typeof createHeartbeatConfig>;
  heartbeatEngine: ReturnType<typeof createHeartbeatEngine>;
};
import { registerHeartbeatReadRoutes } from './heartbeat-read.routes.js';
import { registerHeartbeatEditRoutes } from './heartbeat-edit.routes.js';
import { registerHeartbeatActionRoutes } from './heartbeat-action.routes.js';
import { registerHeartbeatEventRoute } from '../heartbeat-ingestion/index.js';

export function registerHeartbeatRoutes(app: FastifyInstance, deps: MonitoringModuleDependencies) {
  registerHeartbeatReadRoutes(app, deps);
  registerHeartbeatEditRoutes(app, deps);
  registerHeartbeatActionRoutes(app, deps);
  registerHeartbeatEventRoute(app, deps);
}
