import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import {
  inventoryAssetRoutes as assets,
  inventoryCategories as categories,
} from '@homora/contracts';
import { registerRoute } from '../../core/http/index.js';
import type { PersonWriter } from '../../core/person-writer.js';
import { getAsset, inventoryOverview, listAssets } from './assets/index.js';
import { createAsset, duplicateAsset, updateAsset } from './assets/index.js';
import { createCategory, listCategories, removeCategory, updateCategory } from './places/index.js';
import { answer } from './errors.js';

/** Specifications and notes make a record larger than the default body limit allows. */
const BODY = { bodyLimit: 200_000 };

function registerCategoryRoutes(app: FastifyInstance, db: DatabaseSync, writer: PersonWriter) {
  registerRoute(app, categories.list, () => ({ categories: listCategories(db) }));
  registerRoute(app, categories.create, async ({ body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      const created = createCategory(db, body);
      record('inventory-create', created.uid);
      return created;
    });
  });
  registerRoute(app, categories.update, async ({ params, body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      const updated = updateCategory(db, params.uid, body);
      record('inventory-update', params.uid);
      return updated;
    });
  });
  registerRoute(app, categories.remove, async ({ params, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      removeCategory(db, params.uid);
      record('inventory-delete', params.uid);
      return { ok: true as const };
    });
  });
}

export function registerRecordRoutes(app: FastifyInstance, db: DatabaseSync, writer: PersonWriter) {
  registerCategoryRoutes(app, db, writer);
  registerRoute(app, assets.overview, ({ query }) => inventoryOverview(db, query.today));
  registerRoute(app, assets.list, ({ query, reply }) => answer(reply, () => listAssets(db, query)));
  registerRoute(app, assets.get, ({ params, query, reply }) =>
    answer(reply, () => getAsset(db, params.uid, query.today)),
  );
  registerRoute(
    app,
    assets.create,
    async ({ body, request, reply }) => {
      const { record } = await writer(request);
      return answer(reply, () => {
        const created = createAsset(db, body);
        record('inventory-create', created.uid);
        return created;
      });
    },
    BODY,
  );
  registerRoute(
    app,
    assets.update,
    async ({ params, body, request, reply }) => {
      const { record } = await writer(request);
      return answer(reply, () => {
        const updated = updateAsset(db, params.uid, body);
        record('inventory-update', params.uid);
        return updated;
      });
    },
    BODY,
  );
  registerRoute(app, assets.duplicate, async ({ params, body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      const created = duplicateAsset(db, params.uid, body.name);
      record('inventory-create', created.uid);
      return created;
    });
  });
}
