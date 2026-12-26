import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { inventoryHouseRoutes as routes } from '@homora/contracts';
import { registerRoute } from '../../../core/http/index.js';
import type { PersonWriter } from '../../../core/person-writer.js';
import type { Collects } from '../devices/index.js';
import { answer } from '../errors.js';
import type { MonitorStates } from '../monitor-links.js';
import { houseContext } from './house-context.js';
import { readHouse, saveHouse } from './house.js';

export function registerHouseRoutes(
  app: FastifyInstance,
  deps: { db: DatabaseSync; writer: PersonWriter; states: MonitorStates; collects: Collects },
) {
  const { db, writer } = deps;
  registerRoute(app, routes.get, () => readHouse(db));
  registerRoute(app, routes.context, () => houseContext(db, deps.states, deps.collects));
  registerRoute(app, routes.save, async ({ body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      saveHouse(db, body);
      // The audit says that the plan changed and nothing of what is on it.
      record('inventory-house', 'house');
      return readHouse(db);
    });
  });
}
