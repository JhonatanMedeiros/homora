import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { networkGuideRoutes as routes } from '@homora/contracts';
import { registerRoute } from '../../../core/http/index.js';
import type { Collects } from '../devices/index.js';
import { readGuide, saveGuide } from './guide.js';

export function registerGuideRoutes(
  app: FastifyInstance,
  { db, collects }: { db: DatabaseSync; collects: Collects },
) {
  registerRoute(app, routes.read, () => readGuide(db, collects));
  registerRoute(app, routes.save, ({ body }) => {
    saveGuide(db, body);
    return readGuide(db, collects);
  });
}
