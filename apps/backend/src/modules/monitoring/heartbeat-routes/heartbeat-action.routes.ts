import type { FastifyInstance } from 'fastify';
import { heartbeatRoutes as routes } from '@homora/contracts';
import { errorBody, registerRoute } from '../../../core/http/index.js';
import type { MonitoringModuleDependencies } from '../monitoring.module.js';
import { createSessionAuditor } from '../../auth/index.js';
import { notFound } from './heartbeat-route-validation.js';

export function registerHeartbeatActionRoutes(
  app: FastifyInstance,
  deps: MonitoringModuleDependencies,
) {
  const { heartbeatConfig: config, auth, audit, events } = deps;
  const record = createSessionAuditor(auth, audit);
  const changed = (id: number) => events.publish('monitor.changed', { serviceId: id });
  registerRoute(app, routes.rotate, async ({ params, request, reply }) => {
    const result = config.rotate(params.id);
    if (!result) return reply.code(404).send(notFound());
    reply.header('Cache-Control', 'no-store');
    await record(request, 'heartbeat-token-rotate', `heartbeat:${params.id}`);
    return result;
  });
  registerRoute(app, routes.remove, async ({ params, request, reply }) => {
    if (!config.remove(params.id)) return reply.code(404).send(notFound());
    await record(request, 'heartbeat-delete', `heartbeat:${params.id}`);
    changed(params.id);
  });
  registerRoute(app, routes.resolve, async ({ params, request, reply }) => {
    const session = await auth.session(request.headers);
    if (!session) return reply.code(401).send(errorBody('auth-required'));
    const actor = `user:${session.userId}`;
    const resolved = config.resolve(params.id, actor, () =>
      audit.record({
        actor,
        action: 'heartbeat-resolve',
        result: 'ok',
        detail: `heartbeat:${params.id}`,
        ipAddress: request.ip,
      }),
    );
    if (!resolved) return reply.code(409).send(errorBody('heartbeat-conflict'));
    changed(params.id);
    return { ok: true };
  });
}
