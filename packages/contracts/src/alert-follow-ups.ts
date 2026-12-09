import { z } from 'zod';
import { defineRoute } from './route.js';

export const alertFollowUpSchema = z
  .object({
    id: z.number().int().positive(),
    decisionId: z.number().int().positive(),
    incidentId: z.number().int().positive().nullable(),
    channelId: z.number().int().positive(),
    channelName: z.string().nullable(),
    serviceName: z.string(),
    step: z.number().int().nonnegative(),
    occurrence: z.number().int().nonnegative(),
    kind: z.enum(['reminder', 'escalation']),
    deadlineAt: z.number().int().nonnegative(),
    nextAttemptAt: z.number().int().nonnegative(),
    state: z.enum([
      'pending',
      'queued',
      'cancelled',
      'skipped',
      'delivered',
      'failed',
      'uncertain',
    ]),
    reason: z.string().nullable(),
  })
  .strict();
export type AlertFollowUp = z.infer<typeof alertFollowUpSchema>;
export const alertFollowUps = {
  list: defineRoute({
    method: 'GET',
    path: '/api/alerts/follow-ups',
    access: 'session',
    query: z
      .object({
        limit: z.coerce.number().int().min(1).max(100).default(20),
        before: z.coerce.number().int().positive().optional(),
      })
      .strict(),
    response: z
      .object({
        items: z.array(alertFollowUpSchema),
        nextBefore: z.number().int().positive().nullable(),
      })
      .strict(),
  }),
};
