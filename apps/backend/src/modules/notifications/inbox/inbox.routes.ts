import type { FastifyInstance } from 'fastify';
import { inbox as routes } from '@homora/contracts';
import { errorBody, registerRoute } from '../../../core/http/index.js';
import type { createInbox } from './inbox.js';

export function registerInboxRoutes(app: FastifyInstance, inbox: ReturnType<typeof createInbox>) {
  registerRoute(app, routes.list, ({ query }) => inbox.list(query.limit, query.before));
  registerRoute(app, routes.readAll, () => {
    inbox.readAll();
    return { ok: true as const };
  });
  registerRoute(app, routes.read, ({ params, reply }) =>
    inbox.read(params.id) ? { ok: true as const } : reply.code(404).send(errorBody('not-found')),
  );
}
