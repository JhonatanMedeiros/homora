import { MACHINE_PUSH_ROUTE, SESSION_ROUTE } from '../core/http/route-access.js';
import type { FastifyInstance } from 'fastify';
import rateLimit from '@fastify/rate-limit';
import { z } from 'zod';
import { AGENT_CHECKS_BODY_MAX, isAgentCheckKey } from '@homora/shared';
import { errorBody, sendSanitizedError } from '../api-error.js';
import {
  fingerprintReview,
  importResults,
  overridesSchema,
  parseDocker,
  toOverrides,
} from '../discovery/index.js';
import type { createAgentChecks, createDockerPush, createDockerState } from '../discovery/index.js';
import type { createServiceConfiguration } from '../services/index.js';
import type { createServiceMonitor } from '../monitoring/index.js';
import type { createAuth } from '../auth/index.js';

const createSchema = z.object({ name: z.string().trim().min(1).max(80) }).strict();
const stateSettingSchema = z.object({ enabled: z.boolean() }).strict();
const idSchema = z.object({ id: z.string().regex(/^[a-f0-9]{32}$/u) }).strict();
const checkParamsSchema = z
  .object({ id: z.string().regex(/^[a-f0-9]{32}$/u), key: z.string().refine(isAgentCheckKey) })
  .strict();
const importSchema = z
  .object({
    ids: z
      .array(z.string().regex(/^[a-f0-9]{12}$/u))
      .min(1)
      .max(200),
    inventoryVersion: z.number().int().safe().positive(),
    expectedVersion: z.number().int().safe().nonnegative(),
    keepPrivate: z.boolean().optional(),
    overrides: overridesSchema,
    preview: z.boolean().optional(),
    fingerprint: z
      .string()
      .regex(/^[a-f0-9]{64}$/u)
      .optional(),
  })
  .strict();

export function registerDockerPushRoutes(
  app: FastifyInstance,
  push: ReturnType<typeof createDockerPush>,
  configuration: ReturnType<typeof createServiceConfiguration>,
  monitor: ReturnType<typeof createServiceMonitor>,
  auth: ReturnType<typeof createAuth>,
  state: ReturnType<typeof createDockerState>,
  agentChecks: ReturnType<typeof createAgentChecks>,
) {
  const actor = async (request: { headers: Parameters<typeof auth.session>[0]; ip: string }) => {
    const session = await auth.session(request.headers);
    return session ? { id: `user:${session.userId}`, ipAddress: request.ip } : null;
  };
  app.get('/api/discovery/sources', SESSION_ROUTE, () => {
    // Silence is the agent-checks rule (it allows for a Homora restart), not raw receipt age.
    const silent = new Set(
      agentChecks
        .measurers()
        .filter((agent) => agent.silent)
        .map((agent) => agent.sourceId),
    );
    return {
      sources: push
        .list()
        .map((source) => Object.assign(source, { checksSilent: silent.has(source.id) })),
    };
  });
  app.get('/api/discovery/state', SESSION_ROUTE, async () => state.settings());
  app.put('/api/discovery/state', SESSION_ROUTE, async (request, reply) => {
    const body = stateSettingSchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send(errorBody('invalid-data'));
    const who = await actor(request);
    if (!who) return reply.code(401).send(errorBody('auth-required'));
    if (!state.setLocal(body.data.enabled, who))
      return reply.code(409).send(errorBody('discovery-disabled'));
    return reply.code(204).send();
  });
  app.put('/api/discovery/sources/:id/state', SESSION_ROUTE, async (request, reply) => {
    const params = idSchema.safeParse(request.params);
    const body = stateSettingSchema.safeParse(request.body);
    if (!params.success || !body.success) return reply.code(400).send(errorBody('invalid-data'));
    const who = await actor(request);
    if (!who) return reply.code(401).send(errorBody('auth-required'));
    if (!state.setRemote(params.data.id, body.data.enabled, who))
      return reply.code(404).send(errorBody('not-found'));
    return reply.code(204).send();
  });
  app.post('/api/discovery/sources', SESSION_ROUTE, async (request, reply) => {
    const body = createSchema.safeParse(request.body);
    if (!body.success) return reply.code(400).send(errorBody('invalid-data'));
    const who = await actor(request);
    if (!who) return reply.code(401).send(errorBody('auth-required'));
    try {
      const source = push.create(body.data.name, who);
      if (!source) return reply.code(409).send(errorBody('source-limit'));
      return reply.code(201).send(source);
    } catch (error) {
      if ((error as { errcode?: number }).errcode === 2067)
        return reply.code(409).send(errorBody('invalid-data'));
      throw error;
    }
  });
  app.post('/api/discovery/sources/:id/rotate', SESSION_ROUTE, async (request, reply) => {
    const params = idSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send(errorBody('invalid-data'));
    const who = await actor(request);
    if (!who) return reply.code(401).send(errorBody('auth-required'));
    const token = push.rotate(params.data.id, who);
    return token ? { token } : reply.code(404).send(errorBody('not-found'));
  });
  app.post('/api/discovery/sources/:id/revoke', SESSION_ROUTE, async (request, reply) => {
    const params = idSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send(errorBody('invalid-data'));
    const who = await actor(request);
    if (!who) return reply.code(401).send(errorBody('auth-required'));
    if (!push.revoke(params.data.id, who)) return reply.code(404).send(errorBody('not-found'));
    return reply.code(204).send();
  });
  app.delete('/api/discovery/sources/:id', SESSION_ROUTE, async (request, reply) => {
    const params = idSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send(errorBody('invalid-data'));
    const who = await actor(request);
    if (!who) return reply.code(401).send(errorBody('auth-required'));
    if (!push.remove(params.data.id, who)) return reply.code(404).send(errorBody('not-found'));
    return reply.code(204).send();
  });
  app.get('/api/discovery/sources/:id/suggestions', SESSION_ROUTE, async (request, reply) => {
    const params = idSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send(errorBody('invalid-data'));
    const source = push.snapshot(params.data.id);
    if (!source) return reply.code(409).send(errorBody('discovery-stale'));
    const { parsed, entries, scanned, skipped, skippedTotal, rejected } = parseDocker(
      source.containers,
    );
    return {
      source: {
        id: source.id,
        name: source.name,
        receivedAt: source.receivedAt,
        version: source.version,
      },
      entries,
      scanned,
      skipped,
      skippedTotal,
      rejected,
      ...configuration.previewImport(parsed),
    };
  });
  app.get('/api/discovery/sources/:id/checks', SESSION_ROUTE, (request, reply) => {
    const params = idSchema.safeParse(request.params);
    if (!params.success) return reply.code(400).send(errorBody('invalid-data'));
    return {
      receivedAt: agentChecks.receivedAt(params.data.id),
      checks: agentChecks.list(params.data.id),
    };
  });
  app.post(
    '/api/discovery/sources/:id/checks/:key/accept',
    SESSION_ROUTE,
    async (request, reply) => {
      const params = checkParamsSchema.safeParse(request.params);
      if (!params.success) return reply.code(400).send(errorBody('invalid-data'));
      const who = await actor(request);
      if (!who) return reply.code(401).send(errorBody('auth-required'));
      const result = agentChecks.accept(params.data.id, params.data.key, who);
      if (result.status === 'not-found')
        return reply.code(404).send(errorBody('agent-check-unavailable'));
      if (result.status === 'exists') return reply.code(409).send(errorBody('agent-check-exists'));
      void monitor.invalidate();
      return reply.code(201).send({ monitorId: result.monitorId });
    },
  );
  app.post('/api/discovery/sources/:id/import', SESSION_ROUTE, async (request, reply) => {
    const params = idSchema.safeParse(request.params);
    const body = importSchema.safeParse(request.body);
    if (!params.success || !body.success) return reply.code(400).send(errorBody('invalid-data'));
    const source = push.snapshot(params.data.id);
    if (!source || source.version !== body.data.inventoryVersion)
      return reply.code(409).send(errorBody('discovery-stale'));
    const ids = [...new Set(body.data.ids)];
    const selected = new Set(ids);
    const { parsed, entries, rejected } = parseDocker(
      source.containers,
      selected,
      toOverrides(body.data.overrides),
    );
    if (entries.length + rejected.length !== selected.size)
      return reply.code(409).send(errorBody('discovery-stale'));
    const digest = fingerprintReview(parsed);
    if (body.data.preview) {
      const review = configuration.previewImport(parsed);
      return {
        ...review,
        fingerprint: digest,
        results: importResults(ids, entries, rejected, review.plan),
      };
    }
    if (body.data.fingerprint !== undefined && body.data.fingerprint !== digest)
      return reply.code(409).send(errorBody('discovery-stale'));
    const result = configuration.applyImport(parsed, {
      keepPrivate: false,
      grantPrivate: body.data.keepPrivate === true,
      expectedVersion: body.data.expectedVersion,
      guard: () => push.isCurrent(params.data.id, body.data.inventoryVersion),
    });
    if (result.status === 'stale') return reply.code(409).send(errorBody('config-changed'));
    void monitor.invalidate();
    return {
      created: result.created,
      plan: result.plan,
      results: importResults(ids, entries, rejected, result.plan),
    };
  });
  void app.register(async (scope) => {
    await scope.register(rateLimit, {
      max: 60,
      timeWindow: '1 minute',
      cache: 10_000,
      errorResponseBuilder: () =>
        Object.assign(new Error('Too many attempts.'), { statusCode: 429 }),
    });
    scope.setErrorHandler((error, request, reply) => {
      if ((error as { code?: string }).code === 'FST_ERR_CTP_BODY_TOO_LARGE')
        return reply.code(413).send(errorBody('inventory-too-large'));
      if ((error as { statusCode?: number }).statusCode === 429)
        return reply.code(429).header('Retry-After', '60').send(errorBody('too-many-attempts'));
      return sendSanitizedError(error, request, reply);
    });
    const agentRoute = (
      path: string,
      bodyLimit: number,
      accept: (token: string, body: unknown) => 'ok' | 'unauthorized' | 'invalid' | 'disabled',
    ) =>
      scope.post(
        path,
        {
          ...MACHINE_PUSH_ROUTE,
          bodyLimit,
          onRequest: async (request, reply) => {
            if (request.headers.origin)
              return reply.code(403).send(errorBody('origin-not-allowed'));
            if (!/^application\/json(?:\s*;|$)/iu.test(request.headers['content-type'] ?? ''))
              return reply.code(415).send(errorBody('invalid-data'));
          },
        },
        async (request, reply) => {
          const token =
            /^Bearer ([a-f0-9]{64})$/u.exec(request.headers.authorization ?? '')?.[1] ?? '';
          const result = accept(token, request.body);
          if (result === 'unauthorized') return reply.code(401).send(errorBody('auth-required'));
          if (result === 'disabled')
            return reply.code(403).send(errorBody('docker-state-disabled'));
          if (result === 'invalid') return reply.code(400).send(errorBody('invalid-data'));
          return reply.code(204).send();
        },
      );
    agentRoute('/docker-push/inventory', 1024 * 1024, push.ingest);
    agentRoute('/docker-push/state', 512 * 1024, state.ingest);
    agentRoute('/docker-push/checks', AGENT_CHECKS_BODY_MAX, agentChecks.ingest);
  });
}
