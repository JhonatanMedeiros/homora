import type { FastifyInstance } from 'fastify';
import { alertDelivery as routes } from '@homora/contracts';
import { errorBody, registerRoute } from '../../../core/http/index.js';
import type { createAlertDeliveryHistory } from './alert-delivery-history.js';
import {
  type AlertRetentionPolicy,
  removedAlertDeliveries,
  removedAlertHistory,
} from '../recovery/index.js';
import type { DatabaseSync } from 'node:sqlite';
import type { createAuth } from '../../auth/index.js';
import { retryAlertDelivery } from '../recovery/index.js';

export function registerAlertDeliveryRoutes(
  app: FastifyInstance,
  history: ReturnType<typeof createAlertDeliveryHistory>,
  db: DatabaseSync,
  policy: AlertRetentionPolicy,
  auth: ReturnType<typeof createAuth>,
  wake: () => void,
) {
  registerRoute(app, routes.retry, async ({ params, request, reply }) => {
    const session = await auth.session(request.headers);
    const result = retryAlertDelivery(
      db,
      params.id,
      { actor: `user:${session?.userId ?? 'unknown'}`, ipAddress: request.ip },
      Date.now(),
    );
    if (result.status === 'missing') return reply.code(404).send(errorBody('not-found'));
    if (result.status === 'ineligible') return reply.code(409).send(errorBody('invalid-data'));
    wake();
    return { id: result.id };
  });
  registerRoute(app, routes.retention, () => ({
    maxAgeMs: policy.maxAgeMs,
    maxEntries: policy.maxEntries,
    removed: removedAlertDeliveries(db),
    removedByType: removedAlertHistory(db),
  }));
  registerRoute(app, routes.list, ({ query }) => history.list(query.limit, query.before));
  registerRoute(
    app,
    routes.attempts,
    ({ params, reply }) =>
      history.attempts(params.id) ?? reply.code(404).send(errorBody('not-found')),
  );
}

export { registerAlertGroupRoutes } from '../groups/index.js';
