import { z } from 'zod';
import { SPEEDTEST_DAYS, SPEEDTEST_MAX_PAGES, SPEEDTEST_STATUSES } from '@homora/shared';
import { idParams, okResponse } from './common.js';
import {
  catalogEntrySchema,
  connectionReadingSchema,
  connectionSchema,
  integrationWidgetSchema,
} from './integration-responses.js';
import {
  createConnectionSchema,
  createWidgetSchema,
  updateConnectionSchema,
  updateWidgetSchema,
} from './integration-schemas.js';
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
  /** Information the person chose not to see. */
  hiddenFields: string[];
};
/** What the connection form sends; the integration's definition then checks it on the server. */
export type ConnectionInput = z.input<typeof updateConnectionSchema>;
export type WidgetInput = z.input<typeof createWidgetSchema>;

const nonnegative = z.number().nonnegative().nullable();
export const speedtestHistorySchema = z.object({
  results: z.array(
    z.object({
      id: z.number().int().nonnegative(),
      status: z.enum(SPEEDTEST_STATUSES),
      /** When the test ran; null when the service gave no readable time. */
      at: z.number().int().nonnegative().nullable(),
      downloadBps: nonnegative,
      uploadBps: nonnegative,
      pingMs: nonnegative,
      jitterMs: nonnegative,
    }),
  ),
  page: z.number().int().positive(),
  lastPage: z.number().int().positive(),
  total: z.number().int().nonnegative(),
});
export type SpeedtestHistory = z.output<typeof speedtestHistorySchema>;

const connection = { invalidParams: { status: 404, code: 'integration-not-found' } } as const;
const widget = { invalidParams: { status: 404, code: 'widget-not-found' } } as const;
const refreshQuery = z.object({ refresh: z.enum(['true', 'false']).optional() }).strict();
const speedtestQuery = z.strictObject({
  page: z
    .union([z.number(), z.string().regex(/^\d{1,5}$/u)])
    .transform(Number)
    .pipe(z.number().int().positive().max(SPEEDTEST_MAX_PAGES))
    .optional(),
  /** Only tests of this many last days; all the service keeps when absent. */
  days: z.enum(SPEEDTEST_DAYS).optional(),
});

export const integrations = {
  catalog: defineRoute({
    method: 'GET',
    path: '/api/integrations/catalog',
    access: 'session',
    response: z.array(catalogEntrySchema),
  }),
  connections: defineRoute({
    method: 'GET',
    path: '/api/connections',
    access: 'session',
    response: z.array(connectionSchema),
  }),
  createConnection: defineRoute({
    method: 'POST',
    path: '/api/connections',
    access: 'session',
    body: createConnectionSchema,
    response: connectionSchema,
    status: 201,
  }),
  updateConnection: defineRoute({
    method: 'PUT',
    path: '/api/connections/:id',
    access: 'session',
    params: idParams,
    ...connection,
    body: updateConnectionSchema,
    response: connectionSchema,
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
    response: connectionReadingSchema,
  }),
  /** One page of past speed tests, newest first, read from the service and not stored. */
  speedtests: defineRoute({
    method: 'GET',
    path: '/api/connections/:id/speedtests',
    access: 'session',
    params: idParams,
    ...connection,
    query: speedtestQuery,
    invalid: 'invalid-query',
    response: speedtestHistorySchema,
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
    response: connectionReadingSchema,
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
    response: connectionReadingSchema,
  }),
  widgets: defineRoute({
    method: 'GET',
    path: '/api/widgets',
    access: 'session',
    response: z.array(integrationWidgetSchema),
  }),
  createWidget: defineRoute({
    method: 'POST',
    path: '/api/widgets',
    access: 'session',
    body: createWidgetSchema,
    invalid: 'invalid-widget',
    response: integrationWidgetSchema,
    status: 201,
  }),
  updateWidget: defineRoute({
    method: 'PATCH',
    path: '/api/widgets/:id',
    access: 'session',
    params: idParams,
    ...widget,
    body: updateWidgetSchema,
    response: integrationWidgetSchema,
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
