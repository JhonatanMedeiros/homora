import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { maintenance as routes } from '@homora/contracts';
import { errorBody, registerRoute } from '../../../core/http/index.js';
import type { AuditLog } from '../../../core/audit.js';
import { createSessionAuditor, type createAuth } from '../../auth/index.js';
import { MaintenanceError, type createMaintenanceStore } from './maintenance.js';
import { followedRecovery } from './maintenance-followed.js';
import { maintenanceSummary } from './maintenance-summary.js';

const failure = (error: MaintenanceError) =>
  error.code === 'overlap'
    ? { status: 409, code: 'maintenance-overlap' as const }
    : error.code === 'service-not-found'
      ? { status: 404, code: 'service-not-found' as const }
      : { status: 400, code: 'invalid-data' as const };

/** Scheduled maintenance windows: list, schedule and cancel. The monitor reads them on its next cycle. */
export function registerServiceMaintenanceRoutes(
  app: FastifyInstance,
  maintenance: ReturnType<typeof createMaintenanceStore>,
  monitor: { invalidate: () => Promise<void> | void },
  auth: ReturnType<typeof createAuth>,
  audit: AuditLog,
  db: DatabaseSync,
) {
  const record = createSessionAuditor(auth, audit);
  registerRoute(app, routes.list, () => ({ windows: maintenance.upcoming() }));
  registerRoute(app, routes.ofService, ({ params }) => ({
    windows: maintenance.ofService(params.id),
  }));
  registerRoute(
    app,
    routes.summary,
    ({ params, reply }) =>
      maintenanceSummary(db, params.id, params.windowId) ??
      reply.code(404).send(errorBody('maintenance-not-found')),
  );
  registerRoute(
    app,
    routes.followed,
    ({ params, reply }) =>
      followedRecovery(db, params.id, params.windowId) ??
      reply.code(404).send(errorBody('maintenance-not-found')),
  );
  registerRoute(app, routes.create, async ({ params, body, request, reply }) => {
    try {
      const created = maintenance.create(params.id, body);
      await record(
        request,
        'service-maintenance-create',
        `${params.id}:${new Date(created.startsAt).toISOString()}/${new Date(created.endsAt).toISOString()}`,
      );
      void monitor.invalidate();
      return created;
    } catch (error) {
      if (!(error instanceof MaintenanceError)) throw error;
      const { status, code } = failure(error);
      return reply.code(status).send(errorBody(code));
    }
  });
  registerRoute(app, routes.remove, async ({ params, request, reply }) => {
    const removed = maintenance.remove(params.id);
    if (!removed) return reply.code(404).send(errorBody('maintenance-not-found'));
    await record(request, 'service-maintenance-delete', `${removed.serviceId}:${removed.id}`);
    void monitor.invalidate();
  });
}
