import { z } from 'zod';
import { defineRoute } from './route.js';

export const alertDecisionSchema = z
  .object({
    id: z.number().int().positive(),
    eventType: z.string(),
    serviceName: z.string(),
    severity: z.enum(['info', 'warning', 'critical']),
    monitorId: z.number().int().positive().nullable(),
    groupId: z.number().int().positive().nullable(),
    ruleId: z.number().int().positive().nullable(),
    silenceId: z.number().int().positive().nullable(),
    openingDecisionId: z.number().int().positive().nullable(),
    outcome: z.enum(['routed', 'discarded', 'suppressed', 'no-channels']),
    createdAt: z.number().int().nonnegative(),
  })
  .strict();
export type AlertDecision = z.infer<typeof alertDecisionSchema>;
export const alertDecisions = {
  list: defineRoute({
    method: 'GET',
    path: '/api/alerts/decisions',
    access: 'session',
    query: z
      .object({
        limit: z.coerce.number().int().min(1).max(100).default(20),
        before: z.coerce.number().int().positive().optional(),
      })
      .strict(),
    response: z
      .object({
        items: z.array(alertDecisionSchema),
        nextBefore: z.number().int().positive().nullable(),
      })
      .strict(),
  }),
};
