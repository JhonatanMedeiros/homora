import { z } from 'zod';
import { anyOf } from './common.js';
import { defineRoute } from './route.js';

/** Each source checks its own query string. A repeated parameter is not one a source reads. */
const sourceQuery = z.record(z.string(), z.string());

export const widgetSources = {
  /** A widget source by contract name; the answer has the shape that contract declares. */
  read: defineRoute({
    method: 'GET',
    path: '/api/widget-sources/:contract',
    access: 'session',
    params: z.strictObject({ contract: z.string() }),
    query: sourceQuery,
    invalid: 'invalid-query',
    response: anyOf<unknown>(),
  }),
  /** The monitoring sources local widgets read: summary, problems, incidents and others. */
  monitoring: defineRoute({
    method: 'GET',
    path: '/api/widget-sources/monitoring/:kind',
    access: 'session',
    params: z.strictObject({ kind: z.string() }),
    query: z.record(z.string(), z.unknown()),
    invalid: 'invalid-query',
    response: anyOf<unknown>(),
  }),
};
