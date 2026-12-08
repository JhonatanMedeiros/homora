import { z } from 'zod';
import {
  heartbeatEventSchema,
  heartbeatInputSchema,
  heartbeatScheduleSchema,
} from './heartbeat-schemas.js';
import { idParams, numericId } from './common.js';
import { defineRoute } from './route.js';

const heartbeat = z.object({
  id: z.number().int().positive(),
  name: z.string(),
  serviceId: z.number().int().positive().nullable(),
  schedule: heartbeatScheduleSchema,
  isPublic: z.boolean(),
  requiresToken: z.boolean(),
  toleranceMs: z.number(),
  maxRuntimeMs: z.number().nullable(),
  enabled: z.boolean(),
  nextAt: z.number(),
  nextDeadline: z.number(),
  status: z.enum(['disabled', 'maintenance', 'failing', 'healthy', 'waiting']),
  conditions: z.array(
    z.object({
      kind: z.enum(['missed', 'runtime', 'failure']),
      startedAt: z.number(),
      runId: z.string().nullable(),
    }),
  ),
  conditionsTruncated: z.boolean(),
  runs: z.array(z.object({ id: z.string(), startedAt: z.number(), deadline: z.number() })),
  runsTruncated: z.boolean(),
  manuallyResolved: z.boolean(),
  occurrences: z.object({
    reported: z.number().int().nonnegative(),
    missed: z.number().int().nonnegative(),
    pending: z.number().int().nonnegative(),
  }),
});
const secret = z.object({ token: z.string() });
const created = z.object({ heartbeat, token: z.string() });
const historyItem = z.object({
  id: z.number(),
  type: z.enum(['start', 'success', 'failure', 'signal']),
  runId: z.string().nullable(),
  message: z.string().nullable(),
  receivedAt: z.number(),
  occurredAt: z.number(),
  stale: z.boolean(),
  duringMaintenance: z.boolean(),
  occurrenceId: z.number().nullable(),
});
const id = { params: idParams, invalidParams: { status: 404, code: 'not-found' } } as const;

export const heartbeatRoutes = {
  preview: defineRoute({
    method: 'POST',
    path: '/api/heartbeats/preview',
    access: 'session',
    body: z.strictObject({
      schedule: heartbeatScheduleSchema,
      toleranceMs: z
        .number()
        .int()
        .min(0)
        .max(30 * 24 * 60 * 60_000),
    }),
    response: z.array(z.object({ scheduledAt: z.number(), deadline: z.number() })),
  }),
  links: defineRoute({
    method: 'GET',
    path: '/api/heartbeats/links',
    access: 'session',
    response: z.array(
      z.object({
        id: z.number().int().positive(),
        serviceId: z.number().int().positive(),
        name: z.string(),
        status: z.enum(['disabled', 'maintenance', 'failing', 'healthy', 'waiting']),
      }),
    ),
  }),
  list: defineRoute({
    method: 'GET',
    path: '/api/heartbeats',
    access: 'session',
    response: z.array(heartbeat),
  }),
  get: defineRoute({
    method: 'GET',
    path: '/api/heartbeats/:id',
    access: 'session',
    ...id,
    response: heartbeat,
  }),
  create: defineRoute({
    method: 'POST',
    path: '/api/heartbeats',
    access: 'session',
    body: heartbeatInputSchema,
    response: created,
    status: 201,
  }),
  update: defineRoute({
    method: 'PUT',
    path: '/api/heartbeats/:id',
    access: 'session',
    ...id,
    body: heartbeatInputSchema,
    response: heartbeat,
  }),
  enable: defineRoute({
    method: 'PUT',
    path: '/api/heartbeats/:id/enabled',
    access: 'session',
    ...id,
    body: z.strictObject({ enabled: z.boolean() }),
    response: heartbeat,
  }),
  rotate: defineRoute({
    method: 'POST',
    path: '/api/heartbeats/:id/token',
    access: 'session',
    ...id,
    response: secret,
  }),
  remove: defineRoute({
    method: 'DELETE',
    path: '/api/heartbeats/:id',
    access: 'session',
    ...id,
    response: null,
  }),
  resolve: defineRoute({
    method: 'POST',
    path: '/api/heartbeats/:id/resolve',
    access: 'session',
    ...id,
    response: z.object({ ok: z.literal(true) }),
  }),
  history: defineRoute({
    method: 'GET',
    path: '/api/heartbeats/:id/events',
    access: 'session',
    ...id,
    query: z.strictObject({ before: numericId.optional() }),
    response: z.array(historyItem),
  }),
  event: defineRoute({
    method: 'POST',
    path: '/api/heartbeats/:id/events',
    access: 'heartbeat-push',
    ...id,
    body: heartbeatEventSchema,
    response: z.object({ ok: z.literal(true) }),
  }),
};
export type Heartbeat = z.infer<typeof heartbeat>;
export type HeartbeatHistoryItem = z.infer<typeof historyItem>;
