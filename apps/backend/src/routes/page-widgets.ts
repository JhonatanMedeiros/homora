import { SESSION_ROUTE } from '../core/http/route-access.js';
import type { FastifyInstance, FastifyReply } from 'fastify';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import type { WidgetDefinition } from '@homora/widgets';
import { MAX_PAGE_WIDGETS } from '@homora/shared';
import { errorBody } from '../api-error.js';
import { parseId } from './params.js';
import { createPageWidgets, type PageWidgetFailure } from '../pages/index.js';

const id = z.number().int().safe().positive();
const orderSchema = z.object({ pageId: id, ids: z.array(id).max(MAX_PAGE_WIDGETS) }).strict();

const failures = {
  'invalid-widget': [400, 'invalid-widget'],
  'invalid-data': [400, 'invalid-data'],
  'widget-limit': [409, 'widget-limit'],
  'widget-version': [409, 'invalid-widget'],
  'widget-not-found': [404, 'widget-not-found'],
} as const;
const refuse = (reply: FastifyReply, reason: PageWidgetFailure) => {
  const [status, code] = failures[reason];
  return reply.code(status).send(errorBody(code));
};

export function registerPageWidgetRoutes(
  app: FastifyInstance,
  sqlite: DatabaseSync,
  resolve?: (type: string) => WidgetDefinition<unknown> | undefined,
) {
  const widgets = createPageWidgets(sqlite, resolve);
  app.get('/api/page-widgets', SESSION_ROUTE, async () => widgets.list());
  app.post('/api/page-widgets', SESSION_ROUTE, async (request, reply) => {
    const result = widgets.create(request.body);
    return result.ok ? reply.code(201).send(result.value) : refuse(reply, result.reason);
  });
  app.put('/api/page-widgets/order', SESSION_ROUTE, async (request, reply) => {
    const parsed = orderSchema.safeParse(request.body);
    if (!parsed.success) return refuse(reply, 'invalid-data');
    const result = widgets.reorder(parsed.data.pageId, parsed.data.ids);
    return result.ok ? result.value : refuse(reply, result.reason);
  });
  app.put<{ Params: { id: string } }>(
    '/api/page-widgets/:id',
    SESSION_ROUTE,
    async (request, reply) => {
      const result = widgets.update(parseId(request.params.id), request.body);
      return result.ok ? result.value : refuse(reply, result.reason);
    },
  );
  app.delete<{ Params: { id: string } }>(
    '/api/page-widgets/:id',
    SESSION_ROUTE,
    async (request, reply) => {
      const result = widgets.remove(parseId(request.params.id));
      return result.ok ? reply.code(204).send() : refuse(reply, result.reason);
    },
  );
}
