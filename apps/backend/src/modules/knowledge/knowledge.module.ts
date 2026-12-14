import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import type { AuditLog } from '../../core/audit.js';
import type { EventBus } from '../../core/events.js';
import type { createAuth } from '../auth/index.js';
import { captureIncidentContext } from './context.js';
import { registerInsightRoutes } from './insights.routes.js';
import { createResolutionStore } from './resolutions.js';
import { registerResolutionRoutes } from './resolutions.routes.js';
import { createKnowledgeWriter } from './route-context.js';
import { registerRunbookRoutes } from './runbooks.routes.js';
import { registerRunRoutes } from './runs.routes.js';

export type KnowledgeModuleDependencies = {
  sqlite: DatabaseSync;
  auth: ReturnType<typeof createAuth>;
  audit: AuditLog;
  events: EventBus;
};

/** Operational memory and reusable procedures. */
export function registerKnowledgeModule(app: FastifyInstance, deps: KnowledgeModuleDependencies) {
  const { sqlite, auth, audit, events } = deps;
  const writer = createKnowledgeWriter(auth, audit);
  // Measured incidents are captured by the runtime as they open; reported ones announce themselves.
  events.subscribe('incident.reported', ({ kind, incident }) => {
    if (kind === 'reported') captureIncidentContext(sqlite, incident.id);
  });
  events.subscribe('incident.proposed', ({ kind, incidentId }) => {
    if (kind === 'reported') captureIncidentContext(sqlite, incidentId);
  });
  registerResolutionRoutes(app, sqlite, createResolutionStore(sqlite), writer);
  registerRunbookRoutes(app, sqlite, writer);
  registerRunRoutes(app, sqlite, writer);
  registerInsightRoutes(app, sqlite);
}
