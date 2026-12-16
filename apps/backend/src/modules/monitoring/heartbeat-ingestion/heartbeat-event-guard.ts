import type { DatabaseSync } from 'node:sqlite';
import type { FastifyRequest } from 'fastify';
import { eq } from 'drizzle-orm';
import { heartbeats, syncDatabase } from '@homora/db';
import { heartbeatRoutes as routes } from '@homora/contracts';
import { errorBody, type ContractRouteOptions } from '../../../core/http/index.js';
import { heartbeatTokenMatches } from '../heartbeat-config/index.js';
import { createHeartbeatThrottle } from './heartbeat-throttle.js';

export function heartbeatBearer(request: FastifyRequest): string {
  return /^Bearer ([A-Za-z0-9_-]{43})$/u.exec(request.headers.authorization ?? '')?.[1] ?? '';
}

export function heartbeatEventOptions(
  sqlite: DatabaseSync,
): ContractRouteOptions<typeof routes.event> {
  const throttle = createHeartbeatThrottle();
  return {
    bodyLimit: 4096,
    onRequest: (request, reply, done) => {
      if (!throttle.ip(request.ip))
        return reply.code(429).header('Retry-After', '60').send(errorBody('heartbeat-rate-limit'));
      done();
    },
    guard: ({ params, request, reply }) => {
      const row = syncDatabase(sqlite)
        .select({ hash: heartbeats.tokenHash })
        .from(heartbeats)
        .where(eq(heartbeats.monitorId, params.id))
        .get();
      if (!heartbeatTokenMatches(row?.hash, heartbeatBearer(request)))
        return reply.code(401).send(errorBody('auth-required'));
      if (!throttle.id(params.id))
        return reply.code(429).header('Retry-After', '60').send(errorBody('heartbeat-rate-limit'));
    },
  };
}
