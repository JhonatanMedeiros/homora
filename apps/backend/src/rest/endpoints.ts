import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { createRestReader } from './read.js';

const query = z
  .object({
    open: z.enum(['true', 'false']).default('false'),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    before: z.coerce.number().int().positive().safe().optional(),
  })
  .strict();
const id = z.object({ id: z.coerce.number().int().positive().safe() }).strict();
type Authorize = (
  scope: string,
) => (request: FastifyRequest, reply: FastifyReply, done: () => void) => void;
type Reader = ReturnType<typeof createRestReader>;

function registerServiceEndpoints(app: FastifyInstance, read: Reader, authorize: Authorize) {
  const options = { exposeHeadRoute: false, preHandler: authorize('services:read') };
  app.get('/api/v1/status', options, () => Promise.resolve(read.status()));
  app.get('/api/v1/services', options, () => Promise.resolve({ services: read.services() }));
  app.get('/api/v1/services/:id', options, (request, reply) => {
    const parsed = id.safeParse(request.params);
    if (!parsed.success) return Promise.resolve(reply.code(400).send({ code: 'invalid-data' }));
    return Promise.resolve(
      read.services().find((service) => service.id === parsed.data.id) ??
        reply.code(404).send({ code: 'not-found' }),
    );
  });
}

export function registerRestEndpoints(
  app: FastifyInstance,
  read: Reader,
  spec: object,
  authorize: Authorize,
) {
  registerServiceEndpoints(app, read, authorize);
  app.get('/api/v1/openapi.json', { exposeHeadRoute: false }, () => Promise.resolve(spec));
  app.get('/api/v1/probes', { exposeHeadRoute: false, preHandler: authorize('probes:read') }, () =>
    Promise.resolve({ probes: read.probes() }),
  );
  app.get(
    '/api/v1/incidents',
    { exposeHeadRoute: false, preHandler: authorize('incidents:read') },
    (request, reply) => {
      const parsed = query.safeParse(request.query);
      if (!parsed.success) return Promise.resolve(reply.code(400).send({ code: 'invalid-query' }));
      return Promise.resolve(
        read.incidents(parsed.data.open === 'true', parsed.data.limit, parsed.data.before),
      );
    },
  );
  app.route({
    method: ['HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'TRACE'],
    url: '/api/v1/*',
    handler: (_request, reply) =>
      Promise.resolve(reply.header('Allow', 'GET').code(405).send({ code: 'method-not-allowed' })),
  });
}
