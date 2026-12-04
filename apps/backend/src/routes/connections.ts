import { IntegrationRowsLimitError } from '@homora/integrations/backend/manifest';
import {
  developmentMockData,
  developmentMockInventory,
  developmentMockResources,
} from '@homora/integrations/backend/development';
import type { FastifyInstance } from 'fastify';
import { createDatabase } from '@homora/db';
import { createVault } from '../vault.js';
import { createIntegrationConnections } from '../integrations/integration-connections.js';
import {
  createConnectionSchema,
  createWidgetSchema,
  refreshQuerySchema,
  updateConnectionSchema,
  updateWidgetSchema,
} from '../integrations/http-schemas.js';
import { parseId } from './params.js';
import { InputError, errorBody } from '../api-error.js';

// The route-access constant inline: this file is at its import budget.
const SESSION_ROUTE = { config: { access: 'session' } } as const;
import { isLegacyUnavailableCode } from '@homora/integrations';

type Db = ReturnType<typeof createDatabase>['db'];
type Vault = ReturnType<typeof createVault>;

function connectionInputError(error: unknown) {
  return errorBody(error instanceof InputError ? error.code : 'integration-save-failed');
}

export function registerConnectionRoutes(
  app: FastifyInstance,
  db: Db,
  vault?: Vault,
  developmentMocks = false,
  onConnectionChanged?: (id: number) => void,
): ReturnType<typeof createIntegrationConnections> {
  const connections = createIntegrationConnections(db, vault, Date.now, onConnectionChanged);

  app.get('/api/connections', SESSION_ROUTE, async () => connections.listConnections());
  app.get('/api/widgets', SESSION_ROUTE, async () => connections.listWidgets());

  app.post('/api/widgets', SESSION_ROUTE, async (request, reply) => {
    const parsed = createWidgetSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send(errorBody('invalid-widget'));
    let widget;
    try {
      widget = await connections.createWidget(
        parsed.data.source
          ? { source: parsed.data.source }
          : { integrationId: parsed.data.integrationId! },
        parsed.data.name,
        parsed.data.serviceId ?? null,
      );
    } catch (error) {
      request.log.warn({ err: error }, 'could not create the integration widget');
      return reply
        .code(error instanceof InputError && isLegacyUnavailableCode(error.code) ? 404 : 502)
        .send(errorBody(error instanceof InputError ? error.code : 'integration-save-failed'));
    }
    if (widget === 'service-missing') return reply.code(404).send(errorBody('service-not-found'));
    if (!widget) return reply.code(404).send(errorBody('integration-not-found'));
    return reply.code(201).send(widget);
  });

  app.patch<{ Params: { id: string } }>(
    '/api/widgets/:id',
    SESSION_ROUTE,
    async (request, reply) => {
      const id = parseId(request.params.id);
      if (id === null) return reply.code(404).send(errorBody('widget-not-found'));
      const parsed = updateWidgetSchema.safeParse(request.body);
      if (!parsed.success) return reply.code(400).send(errorBody('invalid-data'));
      const widget = await connections.updateWidget(id, parsed.data);
      if (widget === 'service-missing') return reply.code(404).send(errorBody('service-not-found'));
      return widget ?? reply.code(404).send(errorBody('widget-not-found'));
    },
  );

  app.delete<{ Params: { id: string } }>(
    '/api/widgets/:id',
    SESSION_ROUTE,
    async (request, reply) => {
      const id = parseId(request.params.id);
      if (id === null) return reply.code(404).send(errorBody('widget-not-found'));
      return (await connections.deleteWidget(id))
        ? { ok: true }
        : reply.code(404).send(errorBody('widget-not-found'));
    },
  );

  app.post('/api/connections', SESSION_ROUTE, async (request, reply) => {
    const parsed = createConnectionSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send(errorBody('invalid-data'));
    try {
      return reply.code(201).send(await connections.createConnection(parsed.data));
    } catch (error) {
      return reply.code(400).send(connectionInputError(error));
    }
  });

  app.put<{ Params: { id: string } }>(
    '/api/connections/:id',
    SESSION_ROUTE,
    async (request, reply) => {
      const id = parseId(request.params.id);
      if (id === null) return reply.code(404).send(errorBody('integration-not-found'));
      const parsed = updateConnectionSchema.safeParse(request.body);
      if (!parsed.success) return reply.code(400).send(errorBody('invalid-data'));
      try {
        const updated = await connections.updateConnection(id, parsed.data);
        return updated ?? reply.code(404).send(errorBody('integration-not-found'));
      } catch (error) {
        return reply.code(400).send(connectionInputError(error));
      }
    },
  );

  app.delete<{ Params: { id: string } }>(
    '/api/connections/:id',
    SESSION_ROUTE,
    async (request, reply) => {
      const id = parseId(request.params.id);
      if (id === null) return reply.code(404).send(errorBody('integration-not-found'));
      const result = await connections.deleteConnection(id);
      if (result === 'missing') return reply.code(404).send(errorBody('integration-not-found'));
      if (result === 'has-widgets')
        return reply.code(409).send(errorBody('integration-has-widgets'));
      return { ok: true };
    },
  );

  app.get<{ Params: { id: string }; Querystring: { refresh?: string } }>(
    '/api/connections/:id/data',
    SESSION_ROUTE,
    async (request, reply) => {
      const id = parseId(request.params.id);
      if (id === null) return reply.code(404).send(errorBody('integration-not-found'));
      const query = refreshQuerySchema.safeParse(request.query);
      if (!query.success) return reply.code(400).send(errorBody('invalid-query'));
      try {
        if (developmentMocks) {
          const connection = (await connections.listConnections()).find((item) => item.id === id);
          const mock = connection && developmentMockData(connection);
          if (mock) return mock;
        }
        const result = await connections.connectionData(id, query.data.refresh === 'true');
        return result ?? reply.code(404).send(errorBody('integration-not-found'));
      } catch (error) {
        request.log.warn({ err: error, connection: id }, 'integration data query failed');
        if (error instanceof IntegrationRowsLimitError)
          return reply.code(502).send(errorBody('integration-rows-limit'));
        return reply.code(502).send(errorBody('integration-query-failed'));
      }
    },
  );

  // Names and ids of nodes and guests: authenticated sessions only (the /api/ hook), never part of
  // the public status page, and not exposed through MCP in this release.
  app.get<{ Params: { id: string }; Querystring: { refresh?: string } }>(
    '/api/connections/:id/guests',
    SESSION_ROUTE,
    async (request, reply) => {
      const id = parseId(request.params.id);
      if (id === null) return reply.code(404).send(errorBody('integration-not-found'));
      const query = refreshQuerySchema.safeParse(request.query);
      if (!query.success) return reply.code(400).send(errorBody('invalid-query'));
      try {
        if (developmentMocks) {
          const connection = (await connections.listConnections()).find((item) => item.id === id);
          const mock = connection && developmentMockInventory(connection);
          if (mock) return mock;
        }
        const result = await connections.inventoryData(id, query.data.refresh === 'true');
        if (result === null) return reply.code(404).send(errorBody('integration-not-found'));
        if (result === 'unsupported-inventory')
          return reply.code(400).send(errorBody('invalid-data'));
        return result;
      } catch (error) {
        request.log.warn({ err: error, connection: id }, 'integration inventory query failed');
        return reply.code(502).send(errorBody('integration-query-failed'));
      }
    },
  );

  // Applications and services from resource inventory: names, IDs and addresses. Authenticated
  // sessions only (the /api/ hook), never part of the public status page or MCP.
  app.get<{ Params: { id: string }; Querystring: { refresh?: string } }>(
    '/api/connections/:id/resources',
    SESSION_ROUTE,
    async (request, reply) => {
      const id = parseId(request.params.id);
      if (id === null) return reply.code(404).send(errorBody('integration-not-found'));
      const query = refreshQuerySchema.safeParse(request.query);
      if (!query.success) return reply.code(400).send(errorBody('invalid-query'));
      try {
        if (developmentMocks) {
          const connection = (await connections.listConnections()).find((item) => item.id === id);
          const mock = connection && developmentMockResources(connection);
          if (mock) return mock;
        }
        const result = await connections.resourcesData(id, query.data.refresh === 'true');
        if (result === null) return reply.code(404).send(errorBody('integration-not-found'));
        if (result === 'unsupported-inventory')
          return reply.code(400).send(errorBody('invalid-data'));
        return result;
      } catch (error) {
        request.log.warn({ err: error, connection: id }, 'integration resources query failed');
        return reply.code(502).send(errorBody('integration-query-failed'));
      }
    },
  );

  app.post<{ Params: { id: string } }>(
    '/api/connections/:id/test',
    SESSION_ROUTE,
    async (request, reply) => {
      const id = parseId(request.params.id);
      if (id === null) return reply.code(404).send(errorBody('integration-not-found'));
      try {
        return (await connections.testConnection(id))
          ? { ok: true }
          : reply.code(404).send(errorBody('integration-not-found'));
      } catch (error) {
        request.log.warn({ err: error, connection: id }, 'integration connection test failed');
        return reply.code(502).send(errorBody('integration-test-failed'));
      }
    },
  );
  return connections;
}
