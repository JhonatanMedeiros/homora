import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { inventoryChoices, inventoryLifecycle as routes } from '@homora/contracts';
import { registerRoute } from '../../core/http/index.js';
import type { PersonWriter } from '../../core/person-writer.js';
import { assetChoices } from './choices.js';
import { deleteAsset, deletionImpact } from './deletion.js';
import { answer } from './errors.js';
import { movePart } from './history/index.js';
import {
  addMaintenance,
  assetHistory,
  removeMaintenance,
  scheduleReview,
} from './history/index.js';
import { restoreAsset, restorePreview, retireAsset, retirementPreview } from './history/index.js';

function registerPartRoutes(app: FastifyInstance, db: DatabaseSync, writer: PersonWriter) {
  registerRoute(app, inventoryChoices, () => ({ assets: assetChoices(db) }));
  registerRoute(app, routes.history, ({ params, reply }) =>
    answer(reply, () => assetHistory(db, params.uid)),
  );
  registerRoute(app, routes.move, async ({ params, body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      const moved = movePart(db, params.uid, body);
      record('inventory-component', params.uid);
      return moved;
    });
  });
  registerRoute(app, routes.addMaintenance, async ({ params, body, request, reply }) => {
    const { actor, record } = await writer(request);
    return answer(reply, () => {
      const history = addMaintenance(db, params.uid, body, actor);
      record('inventory-maintenance', params.uid);
      return history;
    });
  });
  registerRoute(app, routes.removeMaintenance, async ({ params, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      removeMaintenance(db, params.id);
      record('inventory-maintenance', String(params.id));
      return { ok: true as const };
    });
  });
  registerRoute(app, routes.review, async ({ params, body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      const updated = scheduleReview(db, params.uid, body);
      record('inventory-maintenance', params.uid);
      return updated;
    });
  });
}

export function registerLifecycleRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
  writer: PersonWriter,
) {
  registerPartRoutes(app, db, writer);
  registerRoute(app, routes.retirementPreview, ({ params, reply }) =>
    answer(reply, () => retirementPreview(db, params.uid)),
  );
  registerRoute(app, routes.retire, async ({ params, body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      const retired = retireAsset(db, params.uid, body);
      record('inventory-archive', params.uid);
      return retired;
    });
  });
  registerRoute(app, routes.restorePreview, ({ params, reply }) =>
    answer(reply, () => restorePreview(db, params.uid)),
  );
  registerRoute(app, routes.restore, async ({ params, body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      const restored = restoreAsset(db, params.uid, body);
      record('inventory-restore', params.uid);
      return restored;
    });
  });
  registerRoute(app, routes.deletionImpact, ({ params, reply }) =>
    answer(reply, () => deletionImpact(db, params.uid)),
  );
  registerRoute(app, routes.remove, async ({ params, body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      deleteAsset(db, params.uid, body.fingerprint);
      record('inventory-delete', params.uid);
      return { ok: true as const };
    });
  });
}
