import type { FastifyInstance, FastifyRequest } from 'fastify';
import { alertControls as routes } from '@homora/contracts';
import { errorBody, registerRoute } from '../../../core/http/index.js';
import type { createAuth } from '../../auth/index.js';
import type { createAlertControlsStore } from './alert-controls-store.js';

export function registerAlertControlsRoutes(
  app: FastifyInstance,
  store: ReturnType<typeof createAlertControlsStore>,
  auth: ReturnType<typeof createAuth>,
  onSilenceChanged: () => void,
) {
  const writer = async (request: FastifyRequest) => {
    const session = await auth.session(request.headers);
    return { actor: `user:${session?.userId ?? 'unknown'}`, ipAddress: request.ip };
  };
  registerRoute(app, routes.incidents, ({ query }) =>
    store.listIncidents(query.state, query.limit, query.before),
  );
  registerRoute(app, routes.measurementIncidents, ({ query }) =>
    store.listMeasurementIncidents(query.state, query.limit, query.before),
  );
  registerRoute(app, routes.acknowledgement, ({ params, reply }) =>
    store.incidentExists(params.id)
      ? store.acknowledgement(params.id)
      : reply.code(404).send(errorBody('not-found')),
  );
  registerRoute(app, routes.acknowledge, async ({ params, request, reply }) => {
    const result = store.acknowledge(params.id, await writer(request), Date.now());
    if (result.result === 'missing') return reply.code(404).send(errorBody('not-found'));
    if (result.result === 'closed') return reply.code(409).send(errorBody('incident-not-open'));
    return result.acknowledgement;
  });
  registerRoute(app, routes.measurementAcknowledgement, ({ params, reply }) =>
    store.measurementExists(params.id)
      ? store.measurementAcknowledgement(params.id)
      : reply.code(404).send(errorBody('not-found')),
  );
  registerRoute(app, routes.acknowledgeMeasurement, async ({ params, request, reply }) => {
    const result = store.acknowledgeMeasurement(params.id, await writer(request), Date.now());
    if (result.result === 'missing') return reply.code(404).send(errorBody('not-found'));
    if (result.result === 'closed') return reply.code(409).send(errorBody('incident-not-open'));
    return result.acknowledgement;
  });
  registerSilenceRoutes(app, store, writer, onSilenceChanged);
}

function registerSilenceRoutes(
  app: FastifyInstance,
  store: ReturnType<typeof createAlertControlsStore>,
  writer: (request: FastifyRequest) => Promise<{ actor: string; ipAddress: string }>,
  onSilenceChanged: () => void,
) {
  registerRoute(app, routes.silences, () => store.listSilences());
  registerRoute(app, routes.silenceHistory, ({ query }) =>
    store.silenceHistory(query.limit, query.before),
  );
  registerRoute(app, routes.silence, async ({ body, request, reply }) => {
    const user = await writer(request);
    try {
      return store.createSilence(body, user, Date.now());
    } catch {
      return reply.code(400).send(errorBody('invalid-data'));
    }
  });
  registerRoute(app, routes.cancelSilence, async ({ params, request, reply }) => {
    if (!store.cancelSilence(params.id, await writer(request), Date.now()))
      return reply.code(404).send(errorBody('not-found'));
    onSilenceChanged();
    return { ok: true as const };
  });
}
