import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { knowledgeInsights } from '@homora/contracts';
import type { InsightWindow } from '@homora/shared';
import { registerRoute } from '../../../core/http/index.js';
import { recentChanges } from './changes.js';
import { knowledgeSummary } from './insights.js';

export function registerInsightRoutes(app: FastifyInstance, db: DatabaseSync) {
  registerRoute(app, knowledgeInsights.summary, ({ query }) =>
    knowledgeSummary(db, {
      // The contract only lets the offered windows through.
      days: (query.days ?? 30) as InsightWindow,
      monitorId: query.monitorId,
    }),
  );
  registerRoute(app, knowledgeInsights.changes, () => ({ changes: recentChanges(db) }));
}
