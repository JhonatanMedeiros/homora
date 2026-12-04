import { AGENT_MCP_ROUTE } from '../core/http/route-access.js';
import type { FastifyInstance } from 'fastify';
import rateLimit from '@fastify/rate-limit';
import type { DatabaseSync } from 'node:sqlite';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { AGENT_SCOPES } from '../agents/agent-scopes.js';
import { errorBody, sendSanitizedError } from '../api-error.js';
import { copyHeadersToRaw } from '../security-headers.js';
import { createMcp } from './index.js';
import type { createIntegrationConnections } from '../integrations/integration-connections.js';
import type { createProposalService } from '../proposals/index.js';
import type { createVault } from '../vault.js';
import type { DockerSource } from '../discovery/index.js';

export function registerMcpHttp(
  app: FastifyInstance,
  sqlite: DatabaseSync,
  proposals: ReturnType<typeof createProposalService>,
  vault: ReturnType<typeof createVault> | undefined,
  connections: ReturnType<typeof createIntegrationConnections>,
  docker: DockerSource | undefined,
  origins: Set<string>,
  apiPort: number,
) {
  const hosts = new Set([...origins].map((origin) => new URL(origin).host));
  hosts.add(`localhost:${apiPort}`);
  hosts.add(`127.0.0.1:${apiPort}`);
  void app.register(async (scope) => {
    await scope.register(rateLimit, {
      max: 120,
      timeWindow: '1 minute',
      cache: 10_000,
      errorResponseBuilder: () =>
        Object.assign(new Error('Too many requests'), { statusCode: 429 }),
    });
    scope.setErrorHandler((error, request, reply) => {
      if ((error as { statusCode?: number }).statusCode === 429)
        return reply.code(429).header('Retry-After', '60').send(errorBody('too-many-requests'));
      return sendSanitizedError(error, request, reply);
    });
    scope.post('/mcp', AGENT_MCP_ROUTE, async (request, reply) => {
      if (!request.headers.host || !hosts.has(request.headers.host))
        return reply.code(403).send(errorBody('origin-not-allowed'));
      if (request.headers.origin && !origins.has(request.headers.origin))
        return reply.code(403).send(errorBody('origin-not-allowed'));
      const token = /^Bearer ([A-Za-z0-9_-]+)$/i.exec(request.headers.authorization ?? '')?.[1];
      if (!token || !AGENT_SCOPES.some((scopeName) => proposals.authenticate(token, scopeName)))
        return reply.code(401).send(errorBody('auth-required'));
      if (!vault) return reply.code(503).send(errorBody('vault-unavailable'));
      const server = createMcp(sqlite, {
        token,
        connections,
        docker,
      });
      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
        enableJsonResponse: true,
      });
      copyHeadersToRaw(reply);
      reply.hijack();
      try {
        await server.connect(transport);
        await transport.handleRequest(request.raw, reply.raw, request.body);
      } catch (error) {
        request.log.error(
          {
            err: error,
            method: request.method,
            url: request.url.split('?')[0],
          },
          'MCP HTTP request failed',
        );
        if (!reply.raw.headersSent) {
          reply.raw.writeHead(500, { 'content-type': 'application/json' });
          reply.raw.end(JSON.stringify(errorBody('internal-error')));
        } else if (!reply.raw.writableEnded) {
          reply.raw.end();
        }
      } finally {
        await transport.close();
        await server.close();
      }
    });
  });
}
