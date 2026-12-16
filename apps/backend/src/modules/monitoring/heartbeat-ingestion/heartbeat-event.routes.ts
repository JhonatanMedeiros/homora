import type { FastifyInstance } from 'fastify';
import { heartbeatRoutes as routes } from '@homora/contracts';
import { errorBody, registerRoute } from '../../../core/http/index.js';
import type { MonitoringModuleDependencies } from '../monitoring.module.js';
import { HeartbeatIdempotencyConflict } from './heartbeat-ingestion.js';
import { HeartbeatCapacity, HeartbeatConflict } from '../heartbeat-scheduling/index.js';
import { heartbeatBearer, heartbeatEventOptions } from './heartbeat-event-guard.js';
import { HeartbeatTimestampInvalid } from './heartbeat-order.js';

export function registerHeartbeatEventRoute(
  app: FastifyInstance,
  deps: MonitoringModuleDependencies,
) {
  const { heartbeatEngine: engine, sqlite, events } = deps;
  const changed = (id: number) => events.publish('monitor.changed', { serviceId: id });
  registerRoute(
    app,
    routes.event,
    ({ params, body, request, reply }) => {
      try {
        const result = engine.receive(params.id, heartbeatBearer(request), body);
        if (result === 'unauthorized') return reply.code(401).send(errorBody('auth-required'));
        if (result === 'disabled') return reply.code(409).send(errorBody('heartbeat-disabled'));
        if (result === 'backlog') return reply.code(503).send(errorBody('heartbeat-backlog'));
        if (result === 'accepted') changed(params.id);
        return { ok: true };
      } catch (error) {
        if (error instanceof HeartbeatTimestampInvalid)
          return reply.code(400).send(errorBody('invalid-data'));
        if (error instanceof HeartbeatCapacity)
          return reply.code(429).send(errorBody('heartbeat-rate-limit'));
        if (error instanceof HeartbeatConflict || error instanceof HeartbeatIdempotencyConflict)
          return reply.code(409).send(errorBody('heartbeat-conflict'));
        throw error;
      }
    },
    heartbeatEventOptions(sqlite),
  );
}
