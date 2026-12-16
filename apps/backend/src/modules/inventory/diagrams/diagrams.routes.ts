import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { inventoryDiagramRoutes as routes } from '@homora/contracts';
import { registerRoute } from '../../../core/http/index.js';
import type { PersonWriter } from '../../../core/person-writer.js';
import { createDiagram, getDiagram, listDiagrams, removeDiagram, saveDiagram } from './diagrams.js';
import { answer } from '../errors.js';
import type { MonitorStates } from '../monitor-links.js';

export function registerDiagramRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
  writer: PersonWriter,
  states: MonitorStates,
) {
  registerRoute(app, routes.list, () => ({ diagrams: listDiagrams(db) }));
  registerRoute(app, routes.get, ({ params, reply }) =>
    answer(reply, () => getDiagram(db, params.uid, states)),
  );
  registerRoute(app, routes.create, async ({ body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      const uid = createDiagram(db, body.name);
      record('inventory-diagram', uid);
      return getDiagram(db, uid, states);
    });
  });
  registerRoute(app, routes.save, async ({ params, body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      saveDiagram(db, params.uid, body);
      record('inventory-diagram', params.uid);
      return getDiagram(db, params.uid, states);
    });
  });
  registerRoute(app, routes.remove, async ({ params, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      removeDiagram(db, params.uid);
      record('inventory-delete', params.uid);
      return { ok: true as const };
    });
  });
}
