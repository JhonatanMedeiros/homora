import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { monitoring } from '@homora/contracts';
import { registerRoute } from '../../../core/http/index.js';
import { operationalSummary } from './operational-summary.js';

export function registerOperationalSummaryRoutes(app: FastifyInstance, db: DatabaseSync) {
  registerRoute(app, monitoring.operationalSummary, ({ query }) =>
    operationalSummary(db, query.range),
  );
}
