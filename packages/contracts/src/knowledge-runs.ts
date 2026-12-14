/**
 * Runs of a runbook's checklist. A run records what a person did; it runs nothing and never
 * touches the incident it is linked to. Session routes only.
 */
import { z } from 'zod';
import { KNOWLEDGE_LIMITS, RUN_RESULTS } from '@homora/shared';
import { idParams, numericId, okResponse } from './common.js';
import { incidentFactsSchema, knowledgeAuthorSchema } from './knowledge.js';
import { defineRoute } from './route.js';
import { runbookContentSchema } from './runbooks.js';

const id = z.number().int().safe().positive();
const time = z.number().int().safe().nonnegative();
const version = z.number().int().safe().positive();
const notFound = { invalidParams: { status: 404, code: 'knowledge-not-found' } } as const;
const note = z.string().max(KNOWLEDGE_LIMITS.note);

export const runResultSchema = z.enum(RUN_RESULTS);

export const runSummarySchema = z.object({
  id,
  runbookId: id,
  /** The title of the revision the run follows. */
  title: z.string(),
  revision: version,
  incidentId: id.nullable(),
  startedBy: knowledgeAuthorSchema,
  startedAt: time,
  endedAt: time.nullable(),
  result: runResultSchema.nullable(),
  stepCount: z.number().int().nonnegative(),
  doneCount: z.number().int().nonnegative(),
});
export type RunSummary = z.output<typeof runSummarySchema>;

export const runSchema = runSummarySchema.extend({
  version,
  notes: z.string(),
  content: runbookContentSchema,
  references: z.array(z.object({ id, uid: z.string(), title: z.string() })),
  progress: z.array(z.object({ stepId: z.string(), done: z.boolean(), note: z.string() })),
  incident: incidentFactsSchema.nullable(),
  /** The runbook's revision today, which may be newer than the run's. */
  currentRevision: version,
});
export type Run = z.output<typeof runSchema>;

const runQuerySchema = z.strictObject({
  runbookId: numericId.optional(),
  incidentId: numericId.optional(),
  /** `startedAt_id` of the last row of the page before. */
  cursor: z
    .string()
    .regex(/^\d{1,15}_\d{1,15}$/)
    .optional(),
});
export type RunQuery = z.output<typeof runQuerySchema>;

const run = { params: idParams, ...notFound, response: runSchema } as const;

export const knowledgeRuns = {
  list: defineRoute({
    method: 'GET',
    path: '/api/knowledge/runs',
    access: 'session',
    query: runQuerySchema,
    response: z.object({ runs: z.array(runSummarySchema), nextCursor: z.string().nullable() }),
  }),
  get: defineRoute({ method: 'GET', path: '/api/knowledge/runs/:id', access: 'session', ...run }),
  /**
   * Starting again with the same `startKey`, or while this runbook already runs for the same
   * incident, answers the run that exists.
   */
  start: defineRoute({
    method: 'POST',
    path: '/api/knowledge/runs',
    access: 'session',
    body: z.strictObject({
      runbookId: id,
      incidentId: id.optional(),
      startKey: z.string().regex(/^[A-Za-z0-9-]{16,64}$/),
    }),
    response: runSchema,
    status: 201,
  }),
  setStep: defineRoute({
    method: 'PUT',
    path: '/api/knowledge/runs/:id/steps/:stepId',
    access: 'session',
    params: z.strictObject({ id: numericId, stepId: z.string().max(36) }),
    ...notFound,
    body: z.strictObject({ done: z.boolean(), note, version }),
    response: runSchema,
  }),
  setNotes: defineRoute({
    method: 'PUT',
    path: '/api/knowledge/runs/:id',
    access: 'session',
    body: z.strictObject({ notes: note, version }),
    ...run,
  }),
  finish: defineRoute({
    method: 'PUT',
    path: '/api/knowledge/runs/:id/finish',
    access: 'session',
    body: z.strictObject({ result: runResultSchema, version }),
    ...run,
  }),
  /** Only a finished run; it lets a runbook without other references be deleted. */
  remove: defineRoute({
    method: 'DELETE',
    path: '/api/knowledge/runs/:id',
    access: 'session',
    params: idParams,
    ...notFound,
    response: okResponse,
  }),
};
