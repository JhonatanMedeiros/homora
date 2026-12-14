import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { knowledgeRuns } from '@homora/contracts';
import { registerRoute } from '../../core/http/index.js';
import { answer, type KnowledgeWriter } from './route-context.js';
import { finishRun, removeRun, setNotes, setStep, startRun } from './run-writes.js';
import { getRun, listRuns } from './runs.js';

export function registerRunRoutes(app: FastifyInstance, db: DatabaseSync, writer: KnowledgeWriter) {
  registerRoute(app, knowledgeRuns.list, ({ query }) => listRuns(db, query));
  registerRoute(app, knowledgeRuns.get, ({ params, reply }) =>
    answer(reply, () => getRun(db, params.id)),
  );
  registerRoute(app, knowledgeRuns.start, async ({ body, request, reply }) => {
    const { actor } = await writer(request);
    return answer(reply, () => startRun(db, body, actor));
  });
  registerRoute(app, knowledgeRuns.setStep, ({ params, body, reply }) =>
    answer(reply, () => setStep(db, { ...params, ...body })),
  );
  registerRoute(app, knowledgeRuns.setNotes, ({ params, body, reply }) =>
    answer(reply, () => setNotes(db, params.id, body)),
  );
  registerRoute(app, knowledgeRuns.finish, ({ params, body, reply }) =>
    answer(reply, () => finishRun(db, params.id, body)),
  );
  registerRoute(app, knowledgeRuns.remove, async ({ params, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      removeRun(db, params.id);
      record('knowledge-run-delete', String(params.id));
      return { ok: true as const };
    });
  });
}
