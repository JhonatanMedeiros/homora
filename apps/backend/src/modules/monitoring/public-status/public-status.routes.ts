import { publicStatus as routes } from '@homora/contracts';
import { errorBody, registerRoute, sendSanitizedError } from '../../../core/http/index.js';
import type { FastifyInstance } from 'fastify';
import rateLimit from '@fastify/rate-limit';
import type { createAuth } from '../../auth/index.js';
import type { AuditLog } from '../../../core/audit.js';
import type { createPublicStatus } from './public-status.js';

type Auth = ReturnType<typeof createAuth>;
type PublicStatus = ReturnType<typeof createPublicStatus>;
/** The only anonymous API path. Matched exactly: never a prefix. */
export const PUBLIC_STATUS_PATH = '/api/public/status';
export const PUBLIC_RATE_LIMIT = { max: 60, timeWindow: '1 minute' } as const;

export function registerPublicStatusRoutes(
  app: FastifyInstance,
  publicStatus: PublicStatus,
  auth: Auth,
  audit: AuditLog,
) {
  // Encapsulated so the limiter only ever applies to this route.
  void app.register(async (scope) => {
    await scope.register(rateLimit, {
      max: PUBLIC_RATE_LIMIT.max,
      timeWindow: PUBLIC_RATE_LIMIT.timeWindow,
      // Thrown by the plugin, so it must carry the status; the body keeps the API error shape.
      errorResponseBuilder: () =>
        Object.assign(new Error('Too many requests.'), { statusCode: 429 }),
    });
    scope.setErrorHandler((error, request, reply) => {
      if ((error as { statusCode?: number }).statusCode === 429)
        return reply.code(429).header('Retry-After', '60').send(errorBody('too-many-requests'));
      return sendSanitizedError(error, request, reply);
    });
    registerRoute(scope, routes.read, ({ reply }) => {
      const body = publicStatus.snapshot();
      // Off or nothing shared: indistinguishable from a route that does not exist.
      if (!body) return reply.code(404).send(errorBody('not-found'));
      return reply.header('Cache-Control', 'public, max-age=15').send(body);
    });
  });

  const actor = async (headers: Parameters<Auth['session']>[0]) => {
    const session = await auth.session(headers);
    return session ? `user:${session.userId}` : 'user:unknown';
  };
  const admin = () => ({ ...publicStatus.settings(), preview: publicStatus.preview() });

  registerRoute(app, routes.admin, () => admin());
  registerRoute(app, routes.setAdmin, async ({ body, request }) => {
    const before = publicStatus.settings();
    const who = await actor(request.headers);
    if (body.title !== undefined) publicStatus.setTitle(body.title);
    if (body.description !== undefined) publicStatus.setDescription(body.description);
    if (body.enabled !== undefined) publicStatus.setEnabled(body.enabled);
    const after = publicStatus.settings();
    const changed = (detail: string) =>
      audit.record({
        actor: who,
        action: 'public-status-update',
        result: 'ok',
        detail,
        ipAddress: request.ip,
      });
    if (before.enabled !== after.enabled) changed(after.enabled ? 'enabled' : 'disabled');
    if (before.title !== after.title) changed('title');
    if (before.description !== after.description) changed('description');
    return admin();
  });
  registerRoute(app, routes.setServicePublic, async ({ params, body, request, reply }) => {
    const { id } = params;
    const before = publicStatus.publicIds().has(id);
    if (!publicStatus.setServicePublic(id, body.isPublic))
      return reply.code(404).send(errorBody('service-not-found'));
    if (before !== body.isPublic)
      audit.record({
        actor: await actor(request.headers),
        action: 'service-public',
        result: 'ok',
        detail: `${id}:${body.isPublic ? 'public' : 'private'}`,
        ipAddress: request.ip,
      });
    return { id, isPublic: body.isPublic };
  });
}
