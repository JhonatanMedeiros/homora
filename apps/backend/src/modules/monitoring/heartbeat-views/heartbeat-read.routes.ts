import type { FastifyInstance } from 'fastify';
import { heartbeatRoutes as routes } from '@homora/contracts';
import { errorBody, registerRoute } from '../../../core/http/index.js';
import type { MonitoringModuleDependencies } from '../monitoring.module.js';
import { notFound, safeSchedule } from './heartbeat-route-validation.js';

export function registerHeartbeatReadRoutes(
  app: FastifyInstance,
  { heartbeatConfig: config }: MonitoringModuleDependencies,
) {
  registerRoute(app, routes.preview, ({ body, reply }) => {
    const result = safeSchedule(() => config.preview(body.schedule, body.toleranceMs));
    return result ?? reply.code(400).send(errorBody('heartbeat-invalid-schedule'));
  });
  registerRoute(app, routes.links, ({ reply }) => {
    reply.header('Cache-Control', 'no-store');
    return config.links();
  });
  registerRoute(app, routes.list, ({ reply }) => {
    reply.header('Cache-Control', 'no-store');
    return config.list();
  });
  registerRoute(app, routes.get, ({ params, reply }) => {
    reply.header('Cache-Control', 'no-store');
    return config.get(params.id) ?? reply.code(404).send(notFound());
  });
  registerRoute(app, routes.history, ({ params, query, reply }) => {
    reply.header('Cache-Control', 'no-store');
    return config.history(params.id, query.before) ?? reply.code(404).send(notFound());
  });
}
