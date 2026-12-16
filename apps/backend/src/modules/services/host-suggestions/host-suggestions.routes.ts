import { hostSuggestions } from '@homora/contracts';
import { errorBody, registerRoute } from '../../../core/http/index.js';
import type { FastifyInstance } from 'fastify';
import type { DatabaseSync } from 'node:sqlite';
import { createHostSuggestions } from './host-suggestions.js';
import type { createIntegrationConnections } from '../../integrations/index.js';
import type { createServiceConfiguration } from '../service-configuration.js';
import { developmentHostSuggestions } from '@homora/integrations/backend/development';

/**
 * Suggested hosts for cards without one. Authenticated sessions only (the `/api/` hook): guest
 * names and addresses never reach the public status page. Nothing here writes to external systems, and
 * accepting a suggestion is the ordinary `PUT /api/services/:id/host`.
 */
export function registerHostSuggestionRoutes(
  app: FastifyInstance,
  sqlite: DatabaseSync,
  connections: ReturnType<typeof createIntegrationConnections>,
  configuration: ReturnType<typeof createServiceConfiguration>,
  developmentMocks = false,
) {
  const suggestions = createHostSuggestions({
    sqlite,
    connections,
    listServices: () => configuration.listServices(),
    listHosts: configuration.listHosts,
    log: app.log,
  });
  registerRoute(app, hostSuggestions.list, async ({ request, reply }) => {
    try {
      if (developmentMocks) {
        const open = configuration.listServices().filter((service) => !service.hostExternal);
        const linked = new Set(configuration.listHosts().keys());
        for (const connection of await connections.listConnections()) {
          const mock = developmentHostSuggestions(connection, open, linked);
          if (mock) return mock;
        }
      }
      return await suggestions.list();
    } catch (error) {
      request.log.warn({ err: error }, 'could not list host suggestions');
      return reply.code(502).send(errorBody('integration-query-failed'));
    }
  });
  registerRoute(app, hostSuggestions.dismiss, ({ params, body, reply }) =>
    suggestions.setDismissed(params.id, body.host, body.dismissed)
      ? { dismissed: body.dismissed }
      : reply.code(404).send(errorBody('service-not-found')),
  );
}
