import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { restV1, type ResultOf } from '@homora/contracts';
import { registerRoute, type ContractRouteOptions } from '../../../core/http/contract-route.js';
import type { createRestReader } from './read.js';

type Authorize = (
  scope: string,
) => (request: FastifyRequest, reply: FastifyReply, done: () => void) => void;
type Reader = ReturnType<typeof createRestReader>;

/** REST errors carry only a code, unlike the web API's code and message. */
const restErrorBody = (code: string) => ({ code });

export function registerRestEndpoints(
  app: FastifyInstance,
  read: Reader,
  spec: ResultOf<typeof restV1.openapi>,
  authorize: Authorize,
) {
  const scoped = (scope: string): ContractRouteOptions => ({
    exposeHeadRoute: false,
    preHandler: authorize(scope),
    errorBody: restErrorBody,
  });
  registerRoute(app, restV1.status, () => read.status(), scoped('services:read'));
  registerRoute(
    app,
    restV1.services,
    () => ({ services: read.services() }),
    scoped('services:read'),
  );
  registerRoute(
    app,
    restV1.service,
    ({ params, reply }) =>
      read.services().find((service) => service.id === params.id) ??
      reply.code(404).send(restErrorBody('not-found')),
    scoped('services:read'),
  );
  registerRoute(app, restV1.openapi, () => spec, {
    exposeHeadRoute: false,
    errorBody: restErrorBody,
  });
  registerRoute(app, restV1.probes, () => ({ probes: read.probes() }), scoped('probes:read'));
  registerRoute(
    app,
    restV1.incidents,
    ({ query }) => read.incidents(query.open === 'true', query.limit, query.before),
    scoped('incidents:read'),
  );
  app.route({
    method: ['HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'TRACE'],
    url: '/api/v1/*',
    // Part of the token API: answered without a browser origin check, like the routes it covers.
    config: { access: 'agent-rest' },
    handler: (_request, reply) =>
      Promise.resolve(reply.header('Allow', 'GET').code(405).send({ code: 'method-not-allowed' })),
  });
}
