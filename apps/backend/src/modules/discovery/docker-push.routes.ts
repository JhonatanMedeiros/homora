import { discovery, dockerPush } from '@homora/contracts';
import { errorBody, registerRoute, sendSanitizedError } from '../../core/http/index.js';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import rateLimit from '@fastify/rate-limit';
import { z } from 'zod';
import { AGENT_CHECKS_BODY_MAX, isAgentCheckKey } from '@homora/shared';
import { fingerprintReview, importResults, overridesSchema, toOverrides } from './review.js';
import { parseDocker } from './labels.js';
import type { DiscoveryRouteDependencies as Deps } from './route-dependencies.js';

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

const signedOut = (reply: FastifyReply) => reply.code(401).send(errorBody('auth-required'));

export function registerDockerPushRoutes(
  app: FastifyInstance,
  push: Deps['push'],
  configuration: Deps['configuration'],
  monitor: Deps['monitor'],
  auth: Deps['auth'],
  state: Deps['state'],
  agentChecks: Deps['agentChecks'],
) {
  const actor = async (request: FastifyRequest) => {
    const session = await auth.session(request.headers);
    return session ? { id: `user:${session.userId}`, ipAddress: request.ip } : null;
  };
  registerRoute(app, discovery.sources, () => {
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
  registerRoute(app, discovery.state, () => state.settings());
  registerRoute(app, discovery.setLocalState, async ({ body, request, reply }) => {
    const who = await actor(request);
    if (!who) return signedOut(reply);
    if (!state.setLocal(body.enabled, who))
      return reply.code(409).send(errorBody('discovery-disabled'));
  });
  registerRoute(app, discovery.setSourceState, async ({ params, body, request, reply }) => {
    const who = await actor(request);
    if (!who) return signedOut(reply);
    if (!state.setRemote(params.id, body.enabled, who))
      return reply.code(404).send(errorBody('not-found'));
  });
  registerRoute(app, discovery.createSource, async ({ body, request, reply }) => {
    const who = await actor(request);
    if (!who) return signedOut(reply);
    try {
      return push.create(body.name, who) ?? reply.code(409).send(errorBody('source-limit'));
    } catch (error) {
      if ((error as { errcode?: number }).errcode === 2067)
        return reply.code(409).send(errorBody('invalid-data'));
      throw error;
    }
  });
  registerRoute(app, discovery.rotateSource, async ({ params, request, reply }) => {
    const who = await actor(request);
    if (!who) return signedOut(reply);
    const token = push.rotate(params.id, who);
    return token ? { token } : reply.code(404).send(errorBody('not-found'));
  });
  registerRoute(app, discovery.revokeSource, async ({ params, request, reply }) => {
    const who = await actor(request);
    if (!who) return signedOut(reply);
    if (!push.revoke(params.id, who)) return reply.code(404).send(errorBody('not-found'));
  });
  registerRoute(app, discovery.removeSource, async ({ params, request, reply }) => {
    const who = await actor(request);
    if (!who) return signedOut(reply);
    if (!push.remove(params.id, who)) return reply.code(404).send(errorBody('not-found'));
  });
  registerRoute(app, discovery.sourceSuggestions, ({ params, reply }) => {
    const source = push.snapshot(params.id);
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
  registerRoute(app, discovery.sourceChecks, ({ params }) => ({
    receivedAt: agentChecks.receivedAt(params.id),
    checks: agentChecks.list(params.id),
  }));
  registerRoute(
    app,
    { ...discovery.acceptCheck, params: checkParamsSchema },
    async ({ params, request, reply }) => {
      const who = await actor(request);
      if (!who) return signedOut(reply);
      const result = agentChecks.accept(params.id, params.key, who);
      if (result.status === 'not-found')
        return reply.code(404).send(errorBody('agent-check-unavailable'));
      if (result.status === 'exists') return reply.code(409).send(errorBody('agent-check-exists'));
      void monitor.invalidate();
      return { monitorId: result.monitorId };
    },
  );
  registerRoute(
    app,
    { ...discovery.importSource, body: importSchema },
    ({ params, body, reply }) => {
      const source = push.snapshot(params.id);
      if (!source || source.version !== body.inventoryVersion)
        return reply.code(409).send(errorBody('discovery-stale'));
      const ids = [...new Set(body.ids)];
      const selected = new Set(ids);
      const { parsed, entries, rejected } = parseDocker(
        source.containers,
        selected,
        toOverrides(body.overrides),
      );
      if (entries.length + rejected.length !== selected.size)
        return reply.code(409).send(errorBody('discovery-stale'));
      const digest = fingerprintReview(parsed);
      if (body.preview) {
        const review = configuration.previewImport(parsed);
        return {
          ...review,
          fingerprint: digest,
          results: importResults(ids, entries, rejected, review.plan),
        };
      }
      if (body.fingerprint !== undefined && body.fingerprint !== digest)
        return reply.code(409).send(errorBody('discovery-stale'));
      const result = configuration.applyImport(parsed, {
        keepPrivate: false,
        grantPrivate: body.keepPrivate === true,
        expectedVersion: body.expectedVersion,
        guard: () => push.isCurrent(params.id, body.inventoryVersion),
      });
      if (result.status === 'stale') return reply.code(409).send(errorBody('config-changed'));
      void monitor.invalidate();
      return {
        created: result.created,
        plan: result.plan,
        results: importResults(ids, entries, rejected, result.plan),
      };
    },
  );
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
      contract: (typeof dockerPush)[keyof typeof dockerPush],
      bodyLimit: number,
      accept: (token: string, body: unknown) => 'ok' | 'unauthorized' | 'invalid' | 'disabled',
    ) =>
      registerRoute(
        scope,
        contract,
        ({ body, request, reply }) => {
          const token =
            /^Bearer ([a-f0-9]{64})$/u.exec(request.headers.authorization ?? '')?.[1] ?? '';
          const result = accept(token, body);
          if (result === 'unauthorized') return reply.code(401).send(errorBody('auth-required'));
          if (result === 'disabled')
            return reply.code(403).send(errorBody('docker-state-disabled'));
          if (result === 'invalid') return reply.code(400).send(errorBody('invalid-data'));
          return;
        },
        {
          bodyLimit,
          onRequest: async (request, reply) => {
            if (request.headers.origin)
              return reply.code(403).send(errorBody('origin-not-allowed'));
            if (!/^application\/json(?:\s*;|$)/iu.test(request.headers['content-type'] ?? ''))
              return reply.code(415).send(errorBody('invalid-data'));
          },
        },
      );
    agentRoute(dockerPush.inventory, 1024 * 1024, push.ingest);
    agentRoute(dockerPush.state, 512 * 1024, state.ingest);
    agentRoute(dockerPush.checks, AGENT_CHECKS_BODY_MAX, agentChecks.ingest);
  });
}
