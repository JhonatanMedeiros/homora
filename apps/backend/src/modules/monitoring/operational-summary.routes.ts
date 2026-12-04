import { SESSION_ROUTE, errorBody } from '../../core/http/index.js';
import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { operationalSummary } from './operational-summary.js';

const querySchema = z.object({ range: z.enum(['24h', '7d']).default('24h') }).strict();

export function registerOperationalSummaryRoutes(app: FastifyInstance, db: DatabaseSync) {
  app.get('/api/operational-summary', SESSION_ROUTE, async (request, reply) => {
    const query = querySchema.safeParse(request.query);
    if (!query.success) return reply.code(400).send(errorBody('invalid-query'));
    return operationalSummary(db, query.data.range);
  });
}
