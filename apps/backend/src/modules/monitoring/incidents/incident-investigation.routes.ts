import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { incidents } from '@homora/contracts';
import { errorBody, parseId, registerRoute } from '../../../core/http/index.js';
import { investigateIncident } from './incident-investigation.js';

export function registerIncidentInvestigationRoutes(app: FastifyInstance, db: DatabaseSync) {
  registerRoute(app, incidents.investigation, ({ params, reply }) => {
    const id = parseId(params.id);
    const result = id === null ? null : investigateIncident(db, id);
    return result ?? reply.code(404).send(errorBody('not-found'));
  });
}
