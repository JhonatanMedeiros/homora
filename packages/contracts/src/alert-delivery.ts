import { z } from 'zod';
import { defineRoute } from './route.js';
import { idParams } from './common.js';

const safeError = z.string().nullable();
export const alertDeliveryEntry = z
  .object({
    id: z.number().int().positive(),
    channelId: z.number().int().positive(),
    decisionId: z.number().int().positive().nullable(),
    groupId: z.number().int().positive().nullable(),
    followUpId: z.number().int().positive().nullable(),
    channelName: z.string().nullable(),
    kind: z.enum(['event', 'test', 'retry']),
    eventType: z.enum(['down', 'up', 'reported', 'reported-resolved']),
    serviceName: z.string(),
    state: z.enum([
      'pending',
      'sending',
      'testing',
      'accepted',
      'failed',
      'cancelled',
      'uncertain',
    ]),
    attempts: z.number().int().nonnegative(),
    createdAt: z.number(),
    finishedAt: z.number().nullable(),
    lastError: safeError,
  })
  .strict();
export const alertDeliveryAttempt = z
  .object({
    id: z.number().int().positive(),
    attemptedAt: z.number(),
    result: z.enum(['sending', 'accepted', 'failed', 'cancelled', 'uncertain']),
    error: safeError,
  })
  .strict();
export type AlertDeliveryEntry = z.infer<typeof alertDeliveryEntry>;
export type AlertDeliveryAttempt = z.infer<typeof alertDeliveryAttempt>;

export const alertDelivery = {
  retry: defineRoute({
    method: 'POST',
    path: '/api/alerts/deliveries/:id/retry',
    access: 'session',
    params: idParams,
    invalidParams: { status: 404, code: 'not-found' },
    response: z.object({ id: z.number().int().positive() }).strict(),
    errors: ['not-found', 'invalid-data'],
  }),
  retention: defineRoute({
    method: 'GET',
    path: '/api/alerts/deliveries/retention',
    access: 'session',
    response: z
      .object({
        maxAgeMs: z.number().int().positive(),
        maxEntries: z.number().int().positive(),
        removed: z.number().int().nonnegative(),
        removedByType: z
          .object({
            deliveries: z.number().int().nonnegative(),
            decisions: z.number().int().nonnegative(),
            groups: z.number().int().nonnegative(),
            followUps: z.number().int().nonnegative(),
          })
          .strict(),
      })
      .strict(),
  }),
  list: defineRoute({
    method: 'GET',
    path: '/api/alerts/deliveries',
    access: 'session',
    query: z
      .object({
        limit: z.coerce.number().int().min(1).max(100).default(20),
        before: z.coerce.number().int().positive().optional(),
      })
      .strict(),
    response: z
      .object({
        items: z.array(alertDeliveryEntry),
        nextBefore: z.number().int().positive().nullable(),
      })
      .strict(),
  }),
  attempts: defineRoute({
    method: 'GET',
    path: '/api/alerts/deliveries/:id/attempts',
    access: 'session',
    params: idParams,
    invalidParams: { status: 404, code: 'not-found' },
    response: z.array(alertDeliveryAttempt),
  }),
};
