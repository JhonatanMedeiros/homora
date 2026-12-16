import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { knowledge } from '@homora/contracts';
import { registerRoute } from '../../core/http/index.js';
import { readIncidentFacts } from '../monitoring/index.js';
import { KnowledgeError } from './errors.js';
import type { ResolutionStore } from './resolutions.js';
import { answer, type KnowledgeWriter } from './route-context.js';
import { similarIncidents } from './similarity/index.js';

function registerReads(app: FastifyInstance, db: DatabaseSync, store: ResolutionStore) {
  registerRoute(app, knowledge.monitors, () => ({ monitors: store.monitors() }));
  registerRoute(app, knowledge.resolutions, ({ query }) => store.list(query));
  registerRoute(app, knowledge.resolution, ({ params, reply }) =>
    answer(reply, () => store.get(params.id)),
  );
  registerRoute(app, knowledge.incident, ({ params, reply }) =>
    answer(reply, () => {
      const incident = readIncidentFacts(db, params.incidentId);
      if (!incident) throw new KnowledgeError('incident-not-found');
      return { incident, resolution: store.ofIncident(params.incidentId) };
    }),
  );
  registerRoute(app, knowledge.similar, ({ params, reply }) =>
    answer(reply, () => {
      const items = similarIncidents(db, params.incidentId);
      if (!items) throw new KnowledgeError('incident-not-found');
      return { items };
    }),
  );
  registerRoute(app, knowledge.undocumented, ({ query }) => ({
    incidents: store.undocumented(query.monitorId),
  }));
  registerRoute(app, knowledge.documented, ({ query }) => ({
    incidentIds: store.documented(query.monitorId),
  }));
}

/** Private solutions, one per resolved incident. Writing one never touches the incident. */
export function registerResolutionRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
  store: ResolutionStore,
  writer: KnowledgeWriter,
) {
  registerReads(app, db, store);
  registerRoute(app, knowledge.createResolution, async ({ body, request, reply }) => {
    const { actor, record } = await writer(request);
    return answer(reply, () => {
      const created = store.create(body, actor);
      record('knowledge-resolution-create', String(created.id));
      return created;
    });
  });
  registerRoute(app, knowledge.updateResolution, async ({ params, body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      const updated = store.update(params.id, body);
      record('knowledge-resolution-update', String(params.id));
      return updated;
    });
  });
  registerRoute(app, knowledge.removeResolution, async ({ params, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      store.remove(params.id);
      record('knowledge-resolution-delete', String(params.id));
      return { ok: true as const };
    });
  });
}
