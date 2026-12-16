import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { monitoring } from '@homora/contracts';
import { registerRoute } from '../../../core/http/index.js';
import { monitoringCoverage } from './coverage.js';

export function registerMonitoringCoverageRoutes(app: FastifyInstance, db: DatabaseSync) {
  registerRoute(app, monitoring.coverage, () => monitoringCoverage(db));
}
