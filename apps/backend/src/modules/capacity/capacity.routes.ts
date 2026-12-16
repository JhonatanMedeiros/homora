import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import type { createAuth } from '../auth/index.js';
import { registerCapacityHistoryRoutes } from './reporting/index.js';
import { registerCapacityImportRoutes } from './import.routes.js';
import { registerCapacityListRoutes } from './list.routes.js';
import { registerCapacitySeriesRoutes } from './reporting/index.js';
import { createCapacityRouteContext } from './route-context.js';

export function registerCapacityRoutes(
  app: FastifyInstance,
  sqlite: DatabaseSync,
  auth: ReturnType<typeof createAuth>,
) {
  const context = createCapacityRouteContext(sqlite, auth);
  registerCapacityImportRoutes(app, context);
  registerCapacityListRoutes(app, context);
  registerCapacitySeriesRoutes(app, context);
  registerCapacityHistoryRoutes(app, sqlite);
}
