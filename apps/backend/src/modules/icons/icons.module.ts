import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import type { AuditLog } from '../../core/audit.js';
import { createIconLibrary } from './icon-library.js';
import { createIconStore } from './icon-store.js';
import { registerIconRoutes } from './icons.routes.js';

export type IconsModuleDependencies = {
  auth: Parameters<typeof registerIconRoutes>[2];
  audit: AuditLog;
  sqlite: DatabaseSync;
  /** Where uploaded pictures are kept; without it uploads are refused. */
  directory?: string;
};

export function registerIconsModule(app: FastifyInstance, deps: IconsModuleDependencies) {
  const store = deps.directory ? createIconStore(deps.sqlite, deps.directory) : undefined;
  const storage = store && { store, library: createIconLibrary(deps.sqlite, store) };
  registerIconRoutes(app, storage, deps.auth, deps.audit);
}
