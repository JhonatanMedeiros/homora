/** The runbook library. Session routes only: procedures are private to this installation. */
import { z } from 'zod';
import { KNOWLEDGE_LIMITS, RUN_RESULTS } from '@homora/shared';
import { idParams, numericId, okResponse } from './common.js';
import { knowledgeAuthorSchema } from './knowledge.js';
import { defineRoute } from './route.js';

const id = z.number().int().safe().positive();
const time = z.number().int().safe().nonnegative();
const version = z.number().int().safe().positive();
const notFound = { invalidParams: { status: 404, code: 'knowledge-not-found' } } as const;
const text = (max: number) => z.string().trim().max(max);

export const runbookStepSchema = z.object({
  id: z.string(),
  title: z.string(),
  detail: z.string(),
});

export const runbookContentSchema = z.object({
  title: z.string(),
  purpose: z.string(),
  applicability: z.string(),
  instructions: z.string(),
  steps: z.array(runbookStepSchema),
});

/** A step without an id is new; the server gives it one. */
export const runbookContentInputSchema = z.strictObject({
  title: text(KNOWLEDGE_LIMITS.title).min(1),
  purpose: text(KNOWLEDGE_LIMITS.purpose),
  applicability: text(KNOWLEDGE_LIMITS.applicability),
  instructions: z.string().max(KNOWLEDGE_LIMITS.instructions),
  steps: z
    .array(
      z.strictObject({
        id: z
          .string()
          .regex(/^[A-Za-z0-9-]{1,36}$/)
          .optional(),
        title: text(KNOWLEDGE_LIMITS.stepTitle).min(1),
        detail: z.string().max(KNOWLEDGE_LIMITS.stepDetail),
      }),
    )
    .max(KNOWLEDGE_LIMITS.steps),
});
export type RunbookContentInput = z.output<typeof runbookContentInputSchema>;

export const runbookFieldsSchema = z.strictObject({
  content: runbookContentInputSchema,
  monitorIds: z.array(id).max(KNOWLEDGE_LIMITS.monitors),
  /** The solution this text was drafted from, kept as the revision's origin. */
  sourceResolutionId: id.optional(),
});
export type RunbookFields = z.output<typeof runbookFieldsSchema>;

const boundMonitor = z.object({ id, name: z.string() });
const runbookRef = z.object({ id, uid: z.string(), title: z.string() });

export const runbookSummarySchema = z.object({
  id,
  uid: z.string(),
  title: z.string(),
  purpose: z.string(),
  revision: version,
  archivedAt: time.nullable(),
  updatedAt: time,
  stepCount: z.number().int().nonnegative(),
  monitors: z.array(boundMonitor),
});
export type RunbookSummary = z.output<typeof runbookSummarySchema>;

export const runbookSchema = runbookSummarySchema.extend({
  /** Raised by every change; a write names the version it was made from. */
  version,
  createdAt: time,
  content: runbookContentSchema,
  author: knowledgeAuthorSchema,
  /** The runbooks its text points at, and the ones that point at it. */
  references: z.array(runbookRef),
  referencedBy: z.array(runbookRef),
  runCount: z.number().int().nonnegative(),
  lastRunAt: time.nullable(),
  /** How many finished runs ended each way. */
  outcomes: z.record(z.enum(RUN_RESULTS), z.number().int().nonnegative()),
});
export type Runbook = z.output<typeof runbookSchema>;

export const runbookRevisionSchema = z.object({
  revision: version,
  author: knowledgeAuthorSchema,
  createdAt: time,
  content: runbookContentSchema,
  /** The solution this revision was drafted from, while that record exists. */
  sourceResolutionId: id.nullable(),
});
export type RunbookRevision = z.output<typeof runbookRevisionSchema>;

const runbookQuerySchema = z.strictObject({
  q: z.string().max(KNOWLEDGE_LIMITS.search).optional(),
  monitorId: numericId.optional(),
  archived: z.enum(['true', 'false']).optional(),
  /** `updatedAt_id` of the last row of the page before. */
  cursor: z
    .string()
    .regex(/^\d{1,15}_\d{1,15}$/)
    .optional(),
});
export type RunbookQuery = z.output<typeof runbookQuerySchema>;

/** Why a runbook is suggested for an incident; neither says it will work. */
export const SUGGESTION_REASONS = ['linked-monitor', 'helped-before'] as const;
export const runbookSuggestionSchema = z.object({
  runbook: runbookSummarySchema,
  reasons: z.array(z.enum(SUGGESTION_REASONS)),
});
export type RunbookSuggestion = z.output<typeof runbookSuggestionSchema>;

export const runbooks = {
  suggestions: defineRoute({
    method: 'GET',
    path: '/api/knowledge/incidents/:incidentId/runbooks',
    access: 'session',
    params: z.strictObject({ incidentId: numericId }),
    ...notFound,
    response: z.object({ items: z.array(runbookSuggestionSchema) }),
  }),
  list: defineRoute({
    method: 'GET',
    path: '/api/knowledge/runbooks',
    access: 'session',
    query: runbookQuerySchema,
    response: z.object({
      runbooks: z.array(runbookSummarySchema),
      nextCursor: z.string().nullable(),
    }),
  }),
  get: defineRoute({
    method: 'GET',
    path: '/api/knowledge/runbooks/:id',
    access: 'session',
    params: idParams,
    ...notFound,
    response: runbookSchema,
  }),
  /** Newest first, at most the last hundred. */
  revisions: defineRoute({
    method: 'GET',
    path: '/api/knowledge/runbooks/:id/revisions',
    access: 'session',
    params: idParams,
    ...notFound,
    response: z.object({ revisions: z.array(runbookRevisionSchema) }),
  }),
  create: defineRoute({
    method: 'POST',
    path: '/api/knowledge/runbooks',
    access: 'session',
    body: runbookFieldsSchema,
    response: runbookSchema,
    status: 201,
  }),
  update: defineRoute({
    method: 'PUT',
    path: '/api/knowledge/runbooks/:id',
    access: 'session',
    params: idParams,
    ...notFound,
    body: runbookFieldsSchema.extend({ version }),
    response: runbookSchema,
  }),
  archive: defineRoute({
    method: 'PUT',
    path: '/api/knowledge/runbooks/:id/archive',
    access: 'session',
    params: idParams,
    ...notFound,
    body: z.strictObject({ archived: z.boolean(), version }),
    response: runbookSchema,
  }),
  remove: defineRoute({
    method: 'DELETE',
    path: '/api/knowledge/runbooks/:id',
    access: 'session',
    params: idParams,
    ...notFound,
    response: okResponse,
  }),
};

export const MAX_PORTABLE_RUNBOOKS = 500;

/**
 * A runbook in a configuration file: the current text and, for each monitor, its name and address.
 * No installation id, history, run or incident travels.
 */
export const portableRunbookSchema = runbookContentInputSchema.extend({
  /** Identity across installations, and what `runbook:` links name. */
  id: z.string().regex(/^[A-Za-z0-9-]{1,64}$/u),
  archived: z.boolean().optional(),
  monitors: z
    .array(
      z.strictObject({
        name: z.string().max(200),
        url: z.string().max(2048).optional(),
      }),
    )
    .max(KNOWLEDGE_LIMITS.monitors),
});
export type PortableRunbook = z.output<typeof portableRunbookSchema>;
