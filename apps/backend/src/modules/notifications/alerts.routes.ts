import type { FastifyInstance } from 'fastify';
import type { DatabaseSync } from 'node:sqlite';
import { alertControls, alertDecisions, alertFollowUps } from '@homora/contracts';
import { errorBody, registerRoute } from '../../core/http/index.js';
import type { createAuth } from '../auth/index.js';
import type { AlertRetentionPolicy } from './alert-retention.js';
import { registerAlertManagementRoutes } from './alert-management.routes.js';
import { createAlertDecisionReader, createAlertFollowUpReader } from './alert-decisions.js';
import {
  createAlertStores,
  describeAlertRestorePause,
  resolveAlertRestorePause,
} from './alert-stores.js';

export function registerAlertRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
  auth: ReturnType<typeof createAuth>,
  reconcile: () => void,
  retention: AlertRetentionPolicy,
) {
  const stores = createAlertStores(db);
  registerAlertManagementRoutes(app, db, auth, reconcile, retention, stores);
  registerRoute(app, alertControls.restore, () => describeAlertRestorePause(db));
  registerRoute(app, alertControls.resolveRestore, async ({ body, request, reply }) => {
    const session = await auth.session(request.headers);
    if (
      !resolveAlertRestorePause(
        db,
        body.choice,
        { actor: `user:${session?.userId ?? 'unknown'}`, ipAddress: request.ip },
        Date.now(),
      )
    )
      return reply.code(404).send(errorBody('not-found'));
    reconcile();
    return { ok: true as const };
  });
  const decisions = createAlertDecisionReader(db);
  registerRoute(app, alertDecisions.list, ({ query }) => decisions(query.limit, query.before));
  const followUps = createAlertFollowUpReader(db);
  registerRoute(app, alertFollowUps.list, ({ query }) => followUps(query.limit, query.before));
}
