import { publicStatus as routes } from '@homora/contracts';
import { errorBody, registerRoute, sendSanitizedError } from '../../../core/http/index.js';
import type { FastifyInstance } from 'fastify';
import rateLimit from '@fastify/rate-limit';
import type { createAuth } from '../../auth/index.js';
import type { AuditLog } from '../../../core/audit.js';
import type { createPublicStatus } from './public-status.js';

type Auth = ReturnType<typeof createAuth>;
type PublicStatus = ReturnType<typeof createPublicStatus>;
/**
 * The anonymous API paths are this one and the badge route (`/api/public/badge/:slug.svg`). Each is
 * declared on its contract and matched exactly: never a prefix.
 */
export const PUBLIC_STATUS_PATH = '/api/public/status';
export const PUBLIC_RATE_LIMIT = { max: 60, timeWindow: '1 minute' } as const;

const escapeXml = (value: string) =>
  Array.from(value)
    .filter((char) => {
      const code = char.codePointAt(0) ?? 0;
      return (
        code === 9 ||
        code === 10 ||
        code === 13 ||
        (code >= 32 && (code < 0xd800 || code > 0xdfff) && code !== 0xfffe && code !== 0xffff)
      );
    })
    .join('')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');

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
    registerRoute(scope, routes.badge, ({ params, reply }) => {
      const badge = publicStatus.badge(params.slug);
      if (!badge) return reply.code(404).send(errorBody('not-found'));
      const name = escapeXml(badge.name);
      const status = escapeXml(badge.status);
      const width = Math.max(40, Math.min(500, badge.name.length * 7 + 14));
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width + 70}" height="20" role="img" aria-label="${name}: ${status}"><rect width="${width}" height="20" fill="#555"/><rect x="${width}" width="70" height="20" fill="#444"/><g fill="#fff" font-family="Verdana,sans-serif" font-size="11" text-anchor="middle"><text x="${width / 2}" y="14">${name}</text><text x="${width + 35}" y="14">${status}</text></g></svg>`;
      return reply
        .header('Cache-Control', 'public, max-age=15')
        .header('X-Content-Type-Options', 'nosniff')
        .type('image/svg+xml')
        .send(svg);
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
  const admin = () => ({
    ...publicStatus.settings(),
    preview: publicStatus.preview(),
    badges: publicStatus.badges(),
  });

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
