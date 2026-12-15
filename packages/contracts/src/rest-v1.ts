import { z } from 'zod';
import { defineRoute } from './route.js';

/**
 * The read-only REST API for agents (`/api/v1`). Additions raise its minor version; an
 * incompatible change needs `/api/v2`. The OpenAPI document is generated from these contracts.
 */
const count = z.number().int().min(0);

export const restOpenIncident = z
  .object({ id: z.number().int(), startedAt: z.number().int() })
  .meta({ id: 'OpenIncident' });

export const restMonitor = z
  .object({
    id: z.number().int(),
    name: z.string(),
    group: z.string().nullable(),
    state: z.enum(['up', 'down', 'degraded', 'maintenance', 'unknown']),
    lastCheckedAt: z.string().nullable(),
    latencyMs: z.number().nullable(),
    openIncident: restOpenIncident.nullable(),
  })
  .meta({ id: 'Monitor' });

/** A probe row. The reference flag is not on service rows. */
export const restProbe = restMonitor
  .extend({ connectivityReference: z.boolean() })
  .meta({ id: 'RestProbe' });

export const restIncident = z
  .object({
    id: z.number().int(),
    serviceId: z.number().int(),
    serviceName: z.string(),
    startedAt: z.number().int(),
    endedAt: z.number().int().nullable(),
  })
  .meta({ id: 'Incident' });

export const restError = z.object({ code: z.string() }).meta({ id: 'Error' });

const restStatus = z
  .object({
    counts: z.object({
      up: count,
      down: count,
      degraded: count,
      maintenance: count,
      unknown: count,
    }),
    canMeasure: z.boolean(),
  })
  .meta({ id: 'Status' });

const id = z.strictObject({ id: z.coerce.number().int().positive().safe() });

/** REST errors carry only a code; the scope a route needs is part of its description. */
const errors = ['auth-required', 'insufficient-scope', 'not-found', 'rate-limited'] as const;

export const restV1 = {
  status: defineRoute({
    method: 'GET',
    path: '/api/v1/status',
    access: 'agent-rest',
    response: restStatus,
    errors,
    docs: { description: 'Requires services:read.' },
  }),
  services: defineRoute({
    method: 'GET',
    path: '/api/v1/services',
    access: 'agent-rest',
    response: z.object({ services: z.array(restMonitor) }).meta({ id: 'Services' }),
    errors,
    docs: { description: 'Requires services:read.' },
  }),
  service: defineRoute({
    method: 'GET',
    path: '/api/v1/services/:id',
    access: 'agent-rest',
    params: id,
    response: restMonitor,
    errors,
    docs: { description: 'Requires services:read.' },
  }),
  probes: defineRoute({
    method: 'GET',
    path: '/api/v1/probes',
    access: 'agent-rest',
    response: z.object({ probes: z.array(restProbe) }).meta({ id: 'Probes' }),
    errors,
    docs: { description: 'Requires probes:read.' },
  }),
  incidents: defineRoute({
    method: 'GET',
    path: '/api/v1/incidents',
    access: 'agent-rest',
    query: z.strictObject({
      open: z.enum(['true', 'false']).default('false'),
      limit: z.coerce.number().int().min(1).max(100).default(20),
      before: z.coerce.number().int().positive().safe().optional(),
    }),
    invalid: 'invalid-query',
    response: z
      .object({ incidents: z.array(restIncident), nextBefore: z.number().int().nullable() })
      .meta({ id: 'Incidents' }),
    errors,
    docs: { description: 'Requires incidents:read.' },
  }),
  openapi: defineRoute({
    method: 'GET',
    path: '/api/v1/openapi.json',
    access: 'public',
    response: z.looseObject({
      openapi: z.string(),
      info: z.looseObject({}),
      paths: z.looseObject({}),
      components: z.looseObject({}),
    }),
    docs: { description: 'This document.' },
  }),
} as const;

export const REST_V1_INFO = {
  title: 'Homora read-only API',
  version: '1.1.0',
  description:
    'Read-only local API. Additions raise the minor version; incompatible changes require v2.',
} as const;
