import { SESSION_ROUTE } from '../core/http/route-access.js';
import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { monitoringCoverage } from '../monitoring/index.js';

export function registerMonitoringCoverageRoutes(app: FastifyInstance, db: DatabaseSync) {
  app.get('/api/monitoring/coverage', SESSION_ROUTE, async () => monitoringCoverage(db));
}
