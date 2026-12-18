import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { monitoring } from '@homora/contracts';
import { errorBody, registerRoute } from '../../../core/http/index.js';
import { monitoringCoverage } from './coverage.js';
import { explainService } from './explanation.js';

export function registerMonitoringCoverageRoutes(app: FastifyInstance, db: DatabaseSync) {
  registerRoute(app, monitoring.coverage, () => monitoringCoverage(db));
  registerRoute(
    app,
    monitoring.stateExplanation,
    ({ params, reply }) =>
      explainService(db, params.id) ?? reply.code(404).send(errorBody('service-not-found')),
  );
}
