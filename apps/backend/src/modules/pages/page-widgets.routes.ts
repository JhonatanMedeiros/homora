import type { FastifyInstance, FastifyReply } from 'fastify';
import type { DatabaseSync } from 'node:sqlite';
import { pageWidgets } from '@homora/contracts';
import type { WidgetDefinition } from '@homora/widgets';
import { errorBody, parseId, registerRoute } from '../../core/http/index.js';
import { createPageWidgets, type PageWidgetFailure } from './page-widgets.js';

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
  registerRoute(app, pageWidgets.list, () => widgets.list());
  registerRoute(app, pageWidgets.create, ({ body, reply }) => {
    const result = widgets.create(body);
    return result.ok ? result.value : refuse(reply, result.reason);
  });
  registerRoute(app, pageWidgets.order, ({ body, reply }) => {
    const result = widgets.reorder(body.pageId, body.ids);
    return result.ok ? result.value : refuse(reply, result.reason);
  });
  registerRoute(app, pageWidgets.update, ({ params, body, reply }) => {
    const result = widgets.update(parseId(params.id), body);
    return result.ok ? result.value : refuse(reply, result.reason);
  });
  registerRoute(app, pageWidgets.remove, ({ params, reply }) => {
    const result = widgets.remove(parseId(params.id));
    return result.ok ? undefined : refuse(reply, result.reason);
  });
}
