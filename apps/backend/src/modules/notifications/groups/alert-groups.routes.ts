import type { FastifyInstance } from 'fastify';
import type { DatabaseSync } from 'node:sqlite';
import { alertGroups as routes } from '@homora/contracts';
import { errorBody, registerRoute } from '../../../core/http/index.js';
import { createAlertGroupReader } from './alert-group-reader.js';

export function registerAlertGroupRoutes(app: FastifyInstance, db: DatabaseSync) {
  const reader = createAlertGroupReader(db);
  registerRoute(app, routes.list, ({ query }) => reader.list(query.limit, query.before));
  registerRoute(
    app,
    routes.members,
    ({ params, query, reply }) =>
      reader.members(params.id, query.limit, query.before) ??
      reply.code(404).send(errorBody('not-found')),
  );
}
