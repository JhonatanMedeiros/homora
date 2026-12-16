import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { inventoryTransferRoutes as routes } from '@homora/contracts';
import { MAX_TRANSFER_CHARS } from '@homora/shared';
import { registerRoute } from '../../core/http/index.js';
import type { PersonWriter } from '../../core/person-writer.js';
import { registerImportRoutes } from './import.routes.js';
import { readInventory } from './transfer-reads/index.js';

/** Records in from a spreadsheet, and what a portable file would carry out. */
export function registerTransferRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
  writer: PersonWriter,
) {
  registerImportRoutes(app, db, writer);
  registerRoute(app, routes.summary, () => {
    const section = readInventory(db);
    return {
      assets: section.assets.length,
      diagrams: section.diagrams.length,
      characters: JSON.stringify(section, null, 2).length,
      limit: MAX_TRANSFER_CHARS,
    };
  });
}
