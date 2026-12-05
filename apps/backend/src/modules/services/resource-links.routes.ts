import type { FastifyInstance } from 'fastify';
import type { DatabaseSync } from 'node:sqlite';
import { resourceLinks } from '@homora/contracts';
import { errorBody, registerRoute } from '../../core/http/index.js';
import type { AuditLog } from '../../core/audit.js';
import { createSessionAuditor, type createAuth } from '../auth/index.js';
import { createResourceLinks, ResourceLinkError } from './resource-links.js';

/**
 * Links between cards and external resources. Session required (the `/api/` hook); every change is
 * audited with ids only. Nothing here writes to external services, and external data never rewrites a card:
 * setting the link again is how the user accepts a reviewed change.
 */
export function registerResourceLinkRoutes(
  app: FastifyInstance,
  sqlite: DatabaseSync,
  auth: ReturnType<typeof createAuth>,
  audit: AuditLog,
) {
  const links = createResourceLinks(sqlite);
  const record = createSessionAuditor(auth, audit);
  registerRoute(app, resourceLinks.list, () => links.list());
  registerRoute(app, resourceLinks.set, async ({ params, body, request, reply }) => {
    try {
      const link = links.set(params.id, body);
      await record(
        request,
        'resource-link-set',
        `service:${params.id} connection:${link.integrationId}`,
      );
      return link;
    } catch (error) {
      if (!(error instanceof ResourceLinkError)) throw error;
      return reply.code(error.code === 'invalid-data' ? 400 : 404).send(errorBody(error.code));
    }
  });
  registerRoute(app, resourceLinks.remove, async ({ params, request, reply }) => {
    if (!links.remove(params.id)) return reply.code(404).send(errorBody('resource-link-not-found'));
    await record(request, 'resource-link-remove', `service:${params.id}`);
    return { ok: true as const };
  });
}
