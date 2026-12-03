import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import rateLimit from '@fastify/rate-limit';
import { AGENT_SCOPES } from '../agents/agent-scopes.js';
import type { AuditLog } from '../audit.js';
import type { createProposalService } from '../proposals/index.js';
import { createRestReader, type Measurement } from './read.js';
import { registerRestEndpoints } from './endpoints.js';

const tokenOf = (request: FastifyRequest) =>
  /^Bearer ([A-Za-z0-9_-]+)$/iu.exec(request.headers.authorization ?? '')?.[1];

function requireScope(
  identities: ReturnType<typeof createProposalService>,
  audit: AuditLog,
  required: string,
) {
  return (request: FastifyRequest, reply: FastifyReply, done: () => void) => {
    const token = tokenOf(request);
    const agent = AGENT_SCOPES.map((scope) => identities.authenticate(token, scope)).find(Boolean);
    if (!agent) return reply.code(401).send({ code: 'auth-required' });
    if (!identities.authenticate(token, required))
      return reply.code(403).send({ code: 'insufficient-scope' });
    audit.record({
      actor: agent,
      action: 'rest-read',
      result: 'ok',
      detail: request.routeOptions.url,
    });
    done();
  };
}

export function registerRestRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
  identities: ReturnType<typeof createProposalService>,
  measurement: Measurement,
  audit: AuditLog,
) {
  const read = createRestReader(db, measurement);
  const spec = JSON.parse(
    readFileSync(new URL('../../openapi/v1.json', import.meta.url), 'utf8'),
  ) as object;
  void app.register(async (scope) => {
    await scope.register(rateLimit, {
      max: 120,
      timeWindow: '1 minute',
      cache: 10_000,
      keyGenerator: (request) =>
        createHash('sha256')
          .update(tokenOf(request) ?? request.ip)
          .digest('hex'),
      errorResponseBuilder: () =>
        Object.assign(new Error('Too many requests'), { statusCode: 429 }),
    });
    scope.setErrorHandler((error, _request, reply) =>
      reply.code((error as { statusCode?: number }).statusCode === 429 ? 429 : 500).send({
        code:
          (error as { statusCode?: number }).statusCode === 429
            ? 'too-many-requests'
            : 'internal-error',
      }),
    );
    registerRestEndpoints(scope, read, spec, (scopeName) =>
      requireScope(identities, audit, scopeName),
    );
  });
}
