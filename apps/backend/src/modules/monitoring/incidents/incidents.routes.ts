import type { FastifyInstance } from 'fastify';
import { incidents as incidentRoutes, monitoring } from '@homora/contracts';
import { errorBody, parseId, registerRoute } from '../../../core/http/index.js';
import type { AuditLog } from '../../../core/audit.js';
import { createSessionAuditor, type createAuth } from '../../auth/index.js';
import type { createIncidentStore } from './incidents.js';
import type { createMeasurementGuard } from '../measurement.js';
import type { createObservationStore } from '../observations.js';

/** Incidents, the banner numbers and the per-service alert thresholds (never touched by imports or agents). */
export function registerServiceIncidentRoutes(
  app: FastifyInstance,
  incidents: ReturnType<typeof createIncidentStore>,
  observations: ReturnType<typeof createObservationStore>,
  measurement: Pick<ReturnType<typeof createMeasurementGuard>, 'current'>,
  auth: ReturnType<typeof createAuth>,
  audit: AuditLog,
) {
  const record = createSessionAuditor(auth, audit);
  /** A service id from the path, or null when no such service exists. */
  const known = (raw: string | number) => {
    const id = typeof raw === 'number' ? raw : parseId(raw);
    return id !== null && incidents.serviceExists(id) ? id : null;
  };
  registerRoute(app, monitoring.statusOverview, () => {
    const open = measurement.current();
    return {
      ...incidents.overview(() => observations.uptime('30d')),
      // Never cached with the rest: it must show up and clear as soon as it happens.
      measurement: open
        ? {
            startedAt: open.startedAt,
            reason: open.reason,
            failing: open.failing,
            measured: open.measured,
          }
        : null,
    };
  });
  registerRoute(app, incidentRoutes.list, ({ params, query, reply }) => {
    const id = known(params.id);
    if (id === null) return reply.code(404).send(errorBody('service-not-found'));
    return incidents.list(id, query.limit, query.before);
  });
  registerRoute(
    app,
    incidentRoutes.get,
    ({ params, reply }) =>
      incidents.get(params.id, params.incidentId) ?? reply.code(404).send(errorBody('not-found')),
  );
  registerRoute(app, monitoring.latency, ({ params, query, reply }) => {
    const id = known(params.id);
    if (id === null) return reply.code(404).send(errorBody('service-not-found'));
    return observations.latency(id, query.range ?? '24h');
  });
  registerRoute(app, monitoring.insights, ({ params, reply }) =>
    known(params.id) === null
      ? reply.code(404).send(errorBody('service-not-found'))
      : observations.insights(params.id),
  );
  registerRoute(
    app,
    monitoring.setSettings,
    async ({ params, body, request }) => {
      const before = incidents.settingsOf(params.id);
      incidents.setSettings(params.id, body);
      if (JSON.stringify(before) !== JSON.stringify(body))
        await record(
          request,
          'service-monitoring-update',
          `${params.id}:${body.failureThreshold}/${body.recoveryThreshold}/${body.degradedLatencyMs ?? 'off'}`,
        );
      return body;
    },
    {
      guard: ({ params, reply }) =>
        known(params.id) === null
          ? reply.code(404).send(errorBody('service-not-found'))
          : undefined,
    },
  );
}
