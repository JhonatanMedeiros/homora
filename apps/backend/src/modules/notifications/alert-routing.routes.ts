import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { alertRouting as routes } from '@homora/contracts';
import { errorBody, registerRoute } from '../../core/http/index.js';
import {
  AlertRuleConflict,
  compareAlertRules,
  type createAlertRoutingStore,
} from './routing/index.js';
import { AlertReferenceError } from './alert-selector-references.js';
import type { createAuth } from '../auth/index.js';
import type { DatabaseSync } from 'node:sqlite';

const SQLITE_UNIQUE = 2067;

/** The priority is the one unique value of a rule; Drizzle may wrap the SQLite error. */
function isTakenValue(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return ('errcode' in error && error.errcode === SQLITE_UNIQUE) || isTakenValue(error.cause);
}

/** Only what the person sent wrong is a 400; anything else is ours and must be logged. */
function isInvalidRuleInput(error: unknown) {
  return error instanceof ZodError || error instanceof AlertReferenceError || isTakenValue(error);
}

type Store = ReturnType<typeof createAlertRoutingStore>;
function createWriter(auth: ReturnType<typeof createAuth>) {
  return async (request: FastifyRequest) => {
    const session = await auth.session(request.headers);
    return { actor: `user:${session?.userId ?? 'unknown'}`, ipAddress: request.ip, at: Date.now() };
  };
}

export function registerAlertRoutingRoutes(
  app: FastifyInstance,
  store: Store,
  auth: ReturnType<typeof createAuth>,
  db: DatabaseSync,
) {
  const writer = createWriter(auth);
  registerRoute(app, routes.list, () => store.list());
  registerRoute(app, routes.compare, ({ body, reply }) => {
    try {
      return compareAlertRules(db, body.rules);
    } catch (error) {
      if (isInvalidRuleInput(error)) return reply.code(400).send(errorBody('invalid-data'));
      throw error;
    }
  });
  registerRoute(app, routes.simulate, ({ body, reply }) => {
    try {
      return store.simulate(body);
    } catch (error) {
      if (isInvalidRuleInput(error)) return reply.code(400).send(errorBody('invalid-data'));
      throw error;
    }
  });
  registerRoute(app, routes.create, async ({ body, reply, request }) => {
    try {
      return (
        store.save(body, undefined, undefined, await writer(request)) ??
        reply.code(500).send(errorBody('internal-error'))
      );
    } catch (error) {
      if (isInvalidRuleInput(error)) return reply.code(400).send(errorBody('invalid-data'));
      throw error;
    }
  });
  registerRoute(app, routes.update, async ({ params, body, reply, request }) => {
    try {
      return (
        store.save(body.value, params.id, body.expected, await writer(request)) ??
        reply.code(404).send(errorBody('not-found'))
      );
    } catch (error) {
      if (error instanceof AlertRuleConflict)
        return reply.code(409).send(errorBody('alert-rule-conflict'));
      if (isInvalidRuleInput(error)) return reply.code(400).send(errorBody('invalid-data'));
      throw error;
    }
  });
  registerRoute(app, routes.remove, async ({ params, body, reply, request }) => {
    try {
      return store.remove(params.id, body.expected, await writer(request))
        ? { ok: true as const }
        : reply.code(404).send(errorBody('not-found'));
    } catch (error) {
      if (error instanceof AlertRuleConflict)
        return reply.code(409).send(errorBody('alert-rule-conflict'));
      throw error;
    }
  });
}
