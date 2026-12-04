import type { FastifyInstance } from 'fastify';
import { probes as routes } from '@homora/contracts';
import { ProbeValidationError } from '@homora/shared';
import { errorBody, registerRoute } from '../../core/http/index.js';
import type { AuditLog } from '../../core/audit.js';
import { createSessionAuditor, type createAuth } from '../auth/index.js';
import type { createServiceMonitor } from './monitor.js';
import type { ProbeStore } from './probes.js';

export function registerProbeRoutes(
  app: FastifyInstance,
  probes: ProbeStore,
  monitor: ReturnType<typeof createServiceMonitor>,
  auth: ReturnType<typeof createAuth>,
  audit: AuditLog,
) {
  const record = createSessionAuditor(auth, audit);
  const invalid = (error: unknown) =>
    error instanceof ProbeValidationError
      ? errorBody(`invalid-probe-${error.code.slice('invalid-'.length)}` as 'invalid-probe-name')
      : errorBody('invalid-data');

  registerRoute(app, routes.list, () => probes.list());
  registerRoute(app, routes.create, async ({ body, request, reply }) => {
    try {
      const created = probes.create(body as Parameters<ProbeStore['create']>[0]);
      void monitor.invalidate();
      await record(request, 'probe-create', `probe:${created.id}`);
      return created;
    } catch (error) {
      return reply.code(400).send(invalid(error));
    }
  });
  registerRoute(app, routes.update, async ({ params, body, request, reply }) => {
    try {
      const updated = probes.update(params.id, body as Parameters<ProbeStore['update']>[1]);
      if (!updated) return reply.code(404).send(errorBody('probe-not-found'));
      void monitor.invalidate();
      await record(request, 'probe-update', `probe:${params.id}`);
      return updated;
    } catch (error) {
      return reply.code(400).send(invalid(error));
    }
  });
  registerRoute(app, routes.remove, async ({ params, request, reply }) => {
    if (!probes.remove(params.id)) return reply.code(404).send(errorBody('probe-not-found'));
    void monitor.invalidate();
    await record(request, 'probe-delete', `probe:${params.id}`);
  });
}
