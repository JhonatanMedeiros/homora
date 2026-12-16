import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { runbooks } from '@homora/contracts';
import { registerRoute } from '../../core/http/index.js';
import { KnowledgeError } from './errors.js';
import { answer, type KnowledgeWriter } from './route-context.js';
import { createRunbook, removeRunbook, setArchived, updateRunbook } from './runbook-writes.js';
import { getRunbook, listRunbooks, runbookHistory } from './runbooks.js';
import { suggestRunbooks } from './similarity/index.js';

/** A full runbook is larger than the application's default body limit. */
const BODY = { bodyLimit: 400_000 };

function registerReads(app: FastifyInstance, db: DatabaseSync) {
  registerRoute(app, runbooks.suggestions, ({ params, reply }) =>
    answer(reply, () => {
      const items = suggestRunbooks(db, params.incidentId);
      if (!items) throw new KnowledgeError('incident-not-found');
      return { items };
    }),
  );
  registerRoute(app, runbooks.list, ({ query }) => listRunbooks(db, query));
  registerRoute(app, runbooks.get, ({ params, reply }) =>
    answer(reply, () => getRunbook(db, params.id)),
  );
  registerRoute(app, runbooks.revisions, ({ params, reply }) =>
    answer(reply, () => ({ revisions: runbookHistory(db, params.id) })),
  );
}

export function registerRunbookRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
  writer: KnowledgeWriter,
) {
  registerReads(app, db);
  registerRoute(
    app,
    runbooks.create,
    async ({ body, request, reply }) => {
      const { actor, record } = await writer(request);
      return answer(reply, () => {
        const created = createRunbook(db, { fields: body, author: actor });
        record('knowledge-runbook-create', String(created.id));
        return created;
      });
    },
    BODY,
  );
  registerRoute(
    app,
    runbooks.update,
    async ({ params, body, request, reply }) => {
      const { actor, record } = await writer(request);
      return answer(reply, () => {
        const updated = updateRunbook(db, { id: params.id, fields: body }, actor);
        record('knowledge-runbook-revise', String(params.id));
        return updated;
      });
    },
    BODY,
  );
  registerRoute(app, runbooks.archive, async ({ params, body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      const updated = setArchived(db, params.id, body);
      record('knowledge-runbook-archive', String(params.id));
      return updated;
    });
  });
  registerRoute(app, runbooks.remove, async ({ params, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      removeRunbook(db, params.id);
      record('knowledge-runbook-delete', String(params.id));
      return { ok: true as const };
    });
  });
}
