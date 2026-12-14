import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import type { AuditLog } from '../../core/audit.js';
import { createPersonWriter } from '../../core/person-writer.js';
import type { createAuth } from '../auth/index.js';
import { registerLifecycleRoutes } from './lifecycle.routes.js';
import { registerPlaceRoutes } from './places.routes.js';
import { registerRecordRoutes } from './records.routes.js';

export type InventoryModuleDependencies = {
  sqlite: DatabaseSync;
  auth: ReturnType<typeof createAuth>;
  audit: AuditLog;
};

/** The physical inventory: records, places, addresses, energy and diagrams. */
export function registerInventoryModule(app: FastifyInstance, deps: InventoryModuleDependencies) {
  const { sqlite, auth, audit } = deps;
  const writer = createPersonWriter(auth, audit);
  registerRecordRoutes(app, sqlite, writer);
  registerLifecycleRoutes(app, sqlite, writer);
  registerPlaceRoutes(app, sqlite, writer);
}
