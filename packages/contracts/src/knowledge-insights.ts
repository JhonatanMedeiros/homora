/** What the recorded knowledge shows over a period, and what changed lately. Session only. */
import { z } from 'zod';
import { INSIGHT_WINDOWS, RUN_RESULTS } from '@homora/shared';
import { numericId } from './common.js';
import { knowledgeAuthorSchema } from './knowledge.js';
import { defineRoute } from './route.js';

const id = z.number().int().safe().positive();
const time = z.number().int().safe().nonnegative();
const amount = z.number().int().safe().nonnegative();

const coverage = z.object({ resolved: amount, documented: amount });
/** `meanMs` is null when there is nothing to average, never zero. */
const durations = z.object({ count: amount, meanMs: amount.nullable() });
const outcomes = z.record(z.enum(RUN_RESULTS), amount);

export const insightsSchema = z.object({
  days: z.number().int(),
  /** The window: from `from` up to `to`, both instants, by recovery time. */
  from: time,
  to: time,
  automatic: coverage,
  manual: coverage,
  recurring: z.array(
    z.object({
      monitorId: id,
      monitorName: z.string(),
      reason: z.string(),
      httpStatus: z.number().int().nullable(),
      count: amount,
      documented: amount,
      latestIncidentId: id,
    }),
  ),
  runs: z.object({ total: amount, active: amount, outcomes }),
  runbookUsage: z.array(z.object({ runbookId: id, title: z.string(), runs: amount, outcomes })),
  staleRunbooks: z.array(z.object({ id, title: z.string(), revisedAt: time })),
  /** Automatic incidents, split by whether a linked run was started while they were open. */
  duration: z.object({ withRun: durations, withoutRun: durations }),
});
export type Insights = z.output<typeof insightsSchema>;

export const insightQuerySchema = z.strictObject({
  days: numericId
    .refine((days) => (INSIGHT_WINDOWS as readonly number[]).includes(days))
    .optional(),
  monitorId: numericId.optional(),
});
export type InsightQuery = z.output<typeof insightQuerySchema>;

export const knowledgeChangeSchema = z.object({
  kind: z.enum(['solution', 'runbook']),
  /** The solution or the runbook. */
  id,
  title: z.string(),
  /** Null for a solution. */
  revision: id.nullable(),
  author: knowledgeAuthorSchema,
  at: time,
});
export type KnowledgeChange = z.output<typeof knowledgeChangeSchema>;

export const knowledgeInsights = {
  summary: defineRoute({
    method: 'GET',
    path: '/api/knowledge/insights',
    access: 'session',
    query: insightQuerySchema,
    response: insightsSchema,
  }),
  /** The newest solutions and runbook revisions; runs are listed by their own route. */
  changes: defineRoute({
    method: 'GET',
    path: '/api/knowledge/changes',
    access: 'session',
    response: z.object({ changes: z.array(knowledgeChangeSchema) }),
  }),
};
