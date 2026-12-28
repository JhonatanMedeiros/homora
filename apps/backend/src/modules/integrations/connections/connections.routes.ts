import { IntegrationRowsLimitError } from '@homora/integrations/backend/manifest';
import {
  developmentMockData,
  developmentMockInventory,
  developmentMockResources,
} from '@homora/integrations/backend/development';
import type { FastifyInstance } from 'fastify';
import type { createDatabase } from '@homora/db';
import { integrations } from '@homora/contracts';
import { isLegacyUnavailableCode } from '@homora/integrations';
import type { createVault } from '../../../core/vault.js';
import {
  InputError,
  errorBody,
  registerRoute,
  type RouteContext,
} from '../../../core/http/index.js';
import { createIntegrationConnections } from './integration-connections.js';

type Db = ReturnType<typeof createDatabase>['db'];
type Vault = ReturnType<typeof createVault>;
type Connections = ReturnType<typeof createIntegrationConnections>;

function connectionInputError(error: unknown) {
  return errorBody(error instanceof InputError ? error.code : 'integration-save-failed');
}

export function registerConnectionRoutes(
  app: FastifyInstance,
  db: Db,
  vault?: Vault,
  developmentMocks = false,
  onConnectionChanged?: (id: number) => void,
): Connections {
  const connections = createIntegrationConnections(db, vault, Date.now, onConnectionChanged);
  registerWidgetRoutes(app, connections);
  registerRoute(app, integrations.connections, () => connections.listConnections());
  // The body schemas follow the integration definitions, so they live with the integrations.
  registerRoute(app, integrations.createConnection, async ({ body, reply }) => {
    try {
      return await connections.createConnection(body);
    } catch (error) {
      return reply.code(400).send(connectionInputError(error));
    }
  });
  registerRoute(app, integrations.updateConnection, async ({ params, body, reply }) => {
    try {
      const updated = await connections.updateConnection(params.id, body);
      return updated ?? reply.code(404).send(errorBody('integration-not-found'));
    } catch (error) {
      return reply.code(400).send(connectionInputError(error));
    }
  });
  registerRoute(app, integrations.removeConnection, async ({ params, reply }) => {
    const result = await connections.deleteConnection(params.id);
    if (result === 'missing') return reply.code(404).send(errorBody('integration-not-found'));
    if (result === 'has-widgets') return reply.code(409).send(errorBody('integration-has-widgets'));
    return { ok: true as const };
  });
  registerReadRoutes(app, connections, developmentMocks);
  registerRoute(app, integrations.testConnection, async ({ params, request, reply }) => {
    try {
      return (await connections.testConnection(params.id))
        ? { ok: true as const }
        : reply.code(404).send(errorBody('integration-not-found'));
    } catch (error) {
      request.log.warn({ err: error, connection: params.id }, 'integration connection test failed');
      return reply.code(502).send(errorBody('integration-test-failed'));
    }
  });
  return connections;
}

function registerWidgetRoutes(app: FastifyInstance, connections: Connections) {
  registerRoute(app, integrations.widgets, () => connections.listWidgets());
  registerRoute(app, integrations.createWidget, async ({ body, request, reply }) => {
    let widget;
    try {
      widget = await connections.createWidget(
        body.source ? { source: body.source } : { integrationId: body.integrationId! },
        body.name,
        body.serviceId ?? null,
        body.hiddenFields,
      );
    } catch (error) {
      request.log.warn({ err: error }, 'could not create the integration widget');
      return reply
        .code(error instanceof InputError && isLegacyUnavailableCode(error.code) ? 404 : 502)
        .send(errorBody(error instanceof InputError ? error.code : 'integration-save-failed'));
    }
    if (widget === 'service-missing') return reply.code(404).send(errorBody('service-not-found'));
    return widget ?? reply.code(404).send(errorBody('integration-not-found'));
  });
  registerRoute(app, integrations.updateWidget, async ({ params, body, reply }) => {
    const widget = await connections.updateWidget(params.id, body);
    if (widget === 'service-missing') return reply.code(404).send(errorBody('service-not-found'));
    return widget ?? reply.code(404).send(errorBody('widget-not-found'));
  });
  registerRoute(app, integrations.removeWidget, async ({ params, reply }) =>
    (await connections.deleteWidget(params.id))
      ? { ok: true as const }
      : reply.code(404).send(errorBody('widget-not-found')),
  );
}

type Connection = Awaited<ReturnType<Connections['listConnections']>>[number];
type Inventory = 'inventoryData' | 'resourcesData';
const INVENTORY = {
  inventoryData: { mock: developmentMockInventory, failure: 'integration inventory query failed' },
  resourcesData: { mock: developmentMockResources, failure: 'integration resources query failed' },
} as const;

/** Data, guests and resources of a connection, or the development mock of its type. */
function registerReadRoutes(
  app: FastifyInstance,
  connections: Connections,
  developmentMocks: boolean,
) {
  const mockOf = async <T>(id: number, mock: (connection: Connection) => T) => {
    if (!developmentMocks) return;
    const connection = (await connections.listConnections()).find((item) => item.id === id);
    return connection ? mock(connection) : undefined;
  };
  registerRoute(app, integrations.data, async ({ params, query, request, reply }) => {
    try {
      const mock = await mockOf(params.id, developmentMockData);
      if (mock) return mock;
      const result = await connections.connectionData(params.id, query.refresh === 'true');
      return result ?? reply.code(404).send(errorBody('integration-not-found'));
    } catch (error) {
      request.log.warn({ err: error, connection: params.id }, 'integration data query failed');
      if (error instanceof IntegrationRowsLimitError)
        return reply.code(502).send(errorBody('integration-rows-limit'));
      return reply.code(502).send(errorBody('integration-query-failed'));
    }
  });
  const inventory = (read: Inventory) => {
    const { mock, failure } = INVENTORY[read];
    return async ({
      params,
      query,
      request,
      reply,
    }: Omit<RouteContext<typeof integrations.guests>, 'body'>) => {
      try {
        const mocked = await mockOf(params.id, mock);
        if (mocked) return mocked;
        const result = await connections[read](params.id, query.refresh === 'true');
        if (result === null) return reply.code(404).send(errorBody('integration-not-found'));
        if (result === 'unsupported-inventory')
          return reply.code(400).send(errorBody('invalid-data'));
        return result;
      } catch (error) {
        request.log.warn({ err: error, connection: params.id }, failure);
        return reply.code(502).send(errorBody('integration-query-failed'));
      }
    };
  };
  registerRoute(app, integrations.speedtests, async ({ params, query, request, reply }) => {
    const since = query.days ? Date.now() - Number(query.days) * 24 * 60 * 60_000 : null;
    try {
      const result = await connections.speedtestHistory(params.id, {
        page: query.page ?? 1,
        since,
      });
      if (result === null) return reply.code(404).send(errorBody('integration-not-found'));
      if (result === 'unsupported-history') return reply.code(400).send(errorBody('invalid-data'));
      return result;
    } catch (error) {
      request.log.warn({ err: error, connection: params.id }, 'speedtest history query failed');
      return reply.code(502).send(errorBody('integration-query-failed'));
    }
  });
  registerRoute(app, integrations.guests, inventory('inventoryData'));
  registerRoute(app, integrations.resources, inventory('resourcesData'));
}
