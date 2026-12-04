import type { FastifyInstance } from 'fastify';
import { SESSION_ROUTE } from '../../core/http/index.js';
import type { EventBus } from '../../core/events.js';
import { registerConnectionRoutes } from './connections.routes.js';
import { integrationRegistry } from './integration-registry.js';

type ConnectionRoutes = Parameters<typeof registerConnectionRoutes>;

export type IntegrationsModuleDependencies = {
  db: ConnectionRoutes[1];
  vault: ConnectionRoutes[2];
  events: EventBus;
  developmentMocks: boolean;
};

/** The integration catalog and connections; returns the connections other modules read through. */
export function registerIntegrationsModule(
  app: FastifyInstance,
  { db, vault, events, developmentMocks }: IntegrationsModuleDependencies,
) {
  app.get('/api/integrations/catalog', SESSION_ROUTE, async () => integrationRegistry.describe());
  const connections = registerConnectionRoutes(app, db, vault, developmentMocks, (connectionId) =>
    events.publish('connection.changed', { connectionId }),
  );
  events.subscribe('connection.deleted', ({ connectionId }) =>
    connections.invalidateConnection(connectionId),
  );
  return connections;
}
