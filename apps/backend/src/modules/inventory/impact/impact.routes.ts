import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { networkImpactRoutes as routes } from '@homora/contracts';
import { errorBody, registerRoute } from '../../../core/http/index.js';
import type { MonitorStates } from '../monitor-links.js';
import { readImpact } from './impact.js';

export function registerImpactRoutes(
  app: FastifyInstance,
  { db, states }: { db: DatabaseSync; states: MonitorStates },
) {
  registerRoute(app, routes.get, ({ query, reply }) => {
    const incident = query.incident === undefined ? null : Number(query.incident);
    return (
      readImpact(db, states, incident) ?? reply.code(404).send(errorBody('incident-not-found'))
    );
  });
}
