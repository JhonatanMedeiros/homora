import type { FastifyInstance } from 'fastify';
import type { DatabaseSync } from 'node:sqlite';
import { dependencies as routes } from '@homora/contracts';
import { errorBody, parseId, registerRoute } from '../../../core/http/index.js';
import type { AuditLog } from '../../../core/audit.js';
import { createSessionAuditor, type createAuth } from '../../auth/index.js';
import { DependencyError, createServiceDependencies } from './service-dependencies.js';

/** Manual dependencies between cards. Session required; every change is audited. */
export function registerServiceDependencyRoutes(
  app: FastifyInstance,
  sqlite: DatabaseSync,
  auth: ReturnType<typeof createAuth>,
  audit: AuditLog,
) {
  const dependencies = createServiceDependencies(sqlite);
  const record = createSessionAuditor(auth, audit);
  registerRoute(app, routes.list, () => dependencies.list());
  registerRoute(app, routes.add, async ({ params, body, request, reply }) => {
    const { id } = params;
    try {
      const created = dependencies.add(id, body.dependsOnId);
      if (created)
        await record(request, 'service-dependency-add', `service:${id}->${body.dependsOnId}`);
      return reply.code(created ? 201 : 200).send({ serviceId: id, dependsOnId: body.dependsOnId });
    } catch (error) {
      if (!(error instanceof DependencyError)) throw error;
      const status =
        error.code === 'service-not-found' ? 404 : error.code === 'dependency-cycle' ? 409 : 400;
      return reply.code(status).send(errorBody(error.code));
    }
  });
  registerRoute(app, routes.remove, async ({ params, request, reply }) => {
    const id = parseId(params.id);
    const other = parseId(params.other);
    if (id === null || other === null) return reply.code(404).send({ deleted: false });
    const deleted = dependencies.remove(id, other);
    if (deleted) await record(request, 'service-dependency-remove', `service:${id}->${other}`);
    return reply.code(deleted ? 200 : 404).send({ deleted });
  });
}
