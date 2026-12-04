import { z } from 'zod';
import { anyOf, dto, idParams, listOf, okResponse } from './common.js';
import { defineRoute } from './route.js';

export type LastTest = { at: number; result: string };
/** A connection as the browser sees it: whether a secret or CA is stored, never their values. */
export type Connection = {
  id: number;
  type: string;
  name: string;
  url: string;
  allowPrivate: boolean;
  hasSecret: boolean;
  hasCa: boolean;
  /** Result of the last explicit test; null until the connection is tested. */
  lastTest?: LastTest | null;
  /** Public fields declared by the integration definition (entityId, username, slug, ...). */
  [field: string]: string | number | boolean | LastTest | null | undefined;
};
export type IntegrationWidget = {
  id: number;
  integrationId: number;
  type: string;
  name: string;
  serviceId: number | null;
};
/**
 * What the connection form sends. The server checks it against the integration's definition, so
 * the body schema the server applies lives with the integrations.
 */
export type ConnectionInput = {
  type?: string;
  name?: string;
  url?: string;
  allowPrivate?: boolean;
  openTarget?: string;
  tokenId?: string;
  secret?: string;
  ca?: string;
  removeCa?: boolean;
  [field: string]: string | boolean | undefined;
};
export type WidgetInput = {
  integrationId?: number;
  source?: string;
  name: string;
  serviceId?: number | null;
};

const connection = { invalidParams: { status: 404, code: 'integration-not-found' } } as const;
const widget = { invalidParams: { status: 404, code: 'widget-not-found' } } as const;
const refreshQuery = z.object({ refresh: z.enum(['true', 'false']).optional() }).strict();
/** Integration-specific data; each integration's frontend reads its own shape. */
const integrationData = anyOf<unknown>();

export const integrations = {
  catalog: defineRoute({
    method: 'GET',
    path: '/api/integrations/catalog',
    access: 'session',
    response: anyOf<unknown>(),
  }),
  connections: defineRoute({
    method: 'GET',
    path: '/api/connections',
    access: 'session',
    response: listOf<Connection>(),
  }),
  createConnection: defineRoute({
    method: 'POST',
    path: '/api/connections',
    access: 'session',
    body: dto<ConnectionInput>(),
    response: dto<Connection>(),
    status: 201,
  }),
  updateConnection: defineRoute({
    method: 'PUT',
    path: '/api/connections/:id',
    access: 'session',
    params: idParams,
    ...connection,
    body: dto<ConnectionInput>(),
    response: dto<Connection>(),
  }),
  removeConnection: defineRoute({
    method: 'DELETE',
    path: '/api/connections/:id',
    access: 'session',
    params: idParams,
    ...connection,
    response: okResponse,
  }),
  testConnection: defineRoute({
    method: 'POST',
    path: '/api/connections/:id/test',
    access: 'session',
    params: idParams,
    ...connection,
    response: okResponse,
  }),
  data: defineRoute({
    method: 'GET',
    path: '/api/connections/:id/data',
    access: 'session',
    params: idParams,
    ...connection,
    query: refreshQuery,
    invalid: 'invalid-query',
    response: integrationData,
  }),
  /** Names and ids of nodes and guests; never on the public status page. */
  guests: defineRoute({
    method: 'GET',
    path: '/api/connections/:id/guests',
    access: 'session',
    params: idParams,
    ...connection,
    query: refreshQuery,
    invalid: 'invalid-query',
    response: integrationData,
  }),
  /** Applications and services of a resource inventory; never on the public status page. */
  resources: defineRoute({
    method: 'GET',
    path: '/api/connections/:id/resources',
    access: 'session',
    params: idParams,
    ...connection,
    query: refreshQuery,
    invalid: 'invalid-query',
    response: integrationData,
  }),
  widgets: defineRoute({
    method: 'GET',
    path: '/api/widgets',
    access: 'session',
    response: listOf<IntegrationWidget>(),
  }),
  createWidget: defineRoute({
    method: 'POST',
    path: '/api/widgets',
    access: 'session',
    body: dto<WidgetInput>(),
    invalid: 'invalid-widget',
    response: dto<IntegrationWidget>(),
    status: 201,
  }),
  updateWidget: defineRoute({
    method: 'PATCH',
    path: '/api/widgets/:id',
    access: 'session',
    params: idParams,
    ...widget,
    body: dto<{ serviceId?: number | null; name?: string }>(),
    response: dto<IntegrationWidget>(),
  }),
  removeWidget: defineRoute({
    method: 'DELETE',
    path: '/api/widgets/:id',
    access: 'session',
    params: idParams,
    ...widget,
    response: okResponse,
  }),
};
