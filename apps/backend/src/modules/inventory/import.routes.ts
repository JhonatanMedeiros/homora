import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { inventoryImportRoutes as routes } from '@homora/contracts';
import { registerRoute } from '../../core/http/index.js';
import type { PersonWriter } from '../../core/person-writer.js';
import { answer } from './errors.js';
import { applyImport, previewImport } from './import.js';

export function registerImportRoutes(app: FastifyInstance, db: DatabaseSync, writer: PersonWriter) {
  registerRoute(app, routes.preview, ({ body, reply }) =>
    answer(reply, () => previewImport(db, body.rows)),
  );
  registerRoute(app, routes.apply, async ({ body, request, reply }) => {
    const { record } = await writer(request);
    return answer(reply, () => {
      const { uids, skipped } = applyImport(db, body);
      for (const uid of uids) record('inventory-import', uid);
      return { created: uids.length, skipped };
    });
  });
}
