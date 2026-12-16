import type { FastifyInstance } from 'fastify';
import { heartbeatRoutes as routes } from '@homora/contracts';
import { errorBody, registerRoute } from '../../../core/http/index.js';
import type { MonitoringModuleDependencies } from '../monitoring.module.js';
import { createSessionAuditor } from '../../auth/index.js';
import { HeartbeatCredentialMissing } from '../heartbeat-config/index.js';
import { notFound, safeHeartbeatInput } from './heartbeat-route-validation.js';

export function registerHeartbeatEditRoutes(
  app: FastifyInstance,
  deps: MonitoringModuleDependencies,
) {
  const { heartbeatConfig: config, auth, audit, events } = deps;
  const record = createSessionAuditor(auth, audit);
  const changed = (id: number) => events.publish('monitor.changed', { serviceId: id });
  registerRoute(app, routes.create, async ({ body, request, reply }) => {
    const result = safeHeartbeatInput(() => config.create(body));
    if (result === 'invalid-service') return reply.code(400).send(errorBody('invalid-data'));
    if (!result) return reply.code(400).send(errorBody('heartbeat-invalid-schedule'));
    reply.header('Cache-Control', 'no-store');
    await record(request, 'heartbeat-create', `heartbeat:${result.heartbeat.id}`);
    changed(result.heartbeat.id);
    return result;
  });
  registerRoute(app, routes.update, async ({ params, body, request, reply }) => {
    if (!config.get(params.id)) return reply.code(404).send(notFound());
    const result = safeHeartbeatInput(() => config.update(params.id, body));
    if (result === 'invalid-service') return reply.code(400).send(errorBody('invalid-data'));
    if (!result) return reply.code(400).send(errorBody('heartbeat-invalid-schedule'));
    await record(request, 'heartbeat-update', `heartbeat:${params.id}`);
    changed(params.id);
    return result;
  });
  registerRoute(app, routes.enable, async ({ params, body, request, reply }) => {
    let result;
    try {
      result = config.enable(params.id, body.enabled);
    } catch (error) {
      if (error instanceof HeartbeatCredentialMissing)
        return reply.code(409).send(errorBody('secret-required'));
      throw error;
    }
    if (!result) return reply.code(404).send(notFound());
    await record(request, 'heartbeat-enable', `heartbeat:${params.id}`);
    changed(params.id);
    return result;
  });
}
