import type { FastifyInstance } from 'fastify';
import { summaryLayouts } from '@homora/contracts';
import { errorBody, registerRoute } from '../../core/http/index.js';
import type { DatabaseSync } from 'node:sqlite';
import { createSummaryLayouts } from './summary-layouts.js';

const STATUS = {
  'page-not-found': 404,
  'invalid-summary-layout': 400,
  'summary-layout-conflict': 409,
  'widget-limit': 409,
} as const;

/** The Summary: read every page's arrangement and save one edit of it. */
export function registerSummaryLayoutRoutes(app: FastifyInstance, sqlite: DatabaseSync) {
  const layouts = createSummaryLayouts(sqlite);
  registerRoute(app, summaryLayouts.list, () => layouts.list());
  registerRoute(app, summaryLayouts.save, ({ params, body, reply }) => {
    const result = layouts.save(params.id, body);
    if (!result.ok) return reply.code(STATUS[result.code]).send(errorBody(result.code));
    return result.layout;
  });
}
