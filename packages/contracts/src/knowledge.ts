/** Operational memory and runbooks. Session routes only: everything here is private. */
import { z } from 'zod';
import { KNOWLEDGE_CAUSES, KNOWLEDGE_LIMITS, SIMILARITY_MATCHES } from '@homora/shared';
import { idParams, numericId, okResponse } from './common.js';
import { defineRoute } from './route.js';

const id = z.number().int().safe().positive();
const time = z.number().int().safe().nonnegative();
const version = z.number().int().safe().positive();
const notFound = { invalidParams: { status: 404, code: 'knowledge-not-found' } } as const;

export const knowledgeCauseSchema = z.enum(KNOWLEDGE_CAUSES);

/** Who wrote something; `name` is absent when that account or agent is gone. */
export const knowledgeAuthorSchema = z.object({
  kind: z.enum(['user', 'agent']),
  name: z.string().nullable(),
});
export type KnowledgeAuthor = z.output<typeof knowledgeAuthorSchema>;

/** The monitor a record is about; `id` is null once that monitor no longer exists. */
const monitorRef = z.object({ uid: z.string(), id: id.nullable(), name: z.string() });

export const resolutionSchema = z.object({
  id,
  /** Null when the incident is no longer in the history. */
  incidentId: id.nullable(),
  monitor: monitorRef,
  origin: z.enum(['automatic', 'manual']),
  startedAt: time,
  endedAt: time,
  reason: z.string(),
  httpStatus: z.number().int().nullable(),
  cause: knowledgeCauseSchema,
  diagnosis: z.string(),
  solution: z.string(),
  prevention: z.string(),
  author: knowledgeAuthorSchema,
  createdAt: time,
  updatedAt: time,
  version,
});
export type Resolution = z.output<typeof resolutionSchema>;

const text = (max: number) => z.string().trim().max(max);
export const resolutionFieldsSchema = z.strictObject({
  cause: knowledgeCauseSchema,
  diagnosis: text(KNOWLEDGE_LIMITS.diagnosis),
  solution: text(KNOWLEDGE_LIMITS.solution).min(1),
  prevention: text(KNOWLEDGE_LIMITS.prevention),
});
export type ResolutionFields = z.output<typeof resolutionFieldsSchema>;

/** A recorded incident as the knowledge screens describe it. */
export const incidentFactsSchema = z.object({
  incidentId: id,
  monitorId: id,
  monitorName: z.string(),
  /** Whether the monitor has a detail page. */
  hasService: z.boolean(),
  origin: z.enum(['automatic', 'manual']),
  startedAt: time,
  endedAt: time.nullable(),
  reason: z.string(),
  httpStatus: z.number().int().nullable(),
});
export type KnowledgeIncident = z.output<typeof incidentFactsSchema>;

export const knowledgeMonitorSchema = z.object({
  id: id.nullable(),
  uid: z.string().nullable(),
  name: z.string(),
});
export type KnowledgeMonitor = z.output<typeof knowledgeMonitorSchema>;

/** An earlier documented incident and the recorded facts it shares; never a diagnosis. */
export const similarIncidentSchema = z.object({
  resolutionId: id,
  incidentId: id.nullable(),
  monitor: monitorRef,
  startedAt: time,
  endedAt: time,
  reason: z.string(),
  httpStatus: z.number().int().nullable(),
  cause: knowledgeCauseSchema,
  excerpt: z.string(),
  matches: z.array(z.enum(SIMILARITY_MATCHES)),
});
export type SimilarIncident = z.output<typeof similarIncidentSchema>;

export const resolutionQuerySchema = z.strictObject({
  q: z.string().max(KNOWLEDGE_LIMITS.search).optional(),
  monitorId: numericId.optional(),
  monitorUid: z.string().max(64).optional(),
  cause: knowledgeCauseSchema.optional(),
  /** Recovered in the last this many days. */
  days: numericId.pipe(z.number().max(3650)).optional(),
  cursor: z
    .string()
    .regex(/^\d+_\d+$/u)
    .optional(),
});
export type ResolutionQuery = z.input<typeof resolutionQuerySchema>;

const incidentParams = z.strictObject({ incidentId: numericId });

export const knowledge = {
  monitors: defineRoute({
    method: 'GET',
    path: '/api/knowledge/monitors',
    access: 'session',
    response: z.object({ monitors: z.array(knowledgeMonitorSchema) }),
  }),
  resolutions: defineRoute({
    method: 'GET',
    path: '/api/knowledge/resolutions',
    access: 'session',
    query: resolutionQuerySchema,
    response: z.object({
      resolutions: z.array(resolutionSchema),
      nextCursor: z.string().nullable(),
    }),
  }),
  resolution: defineRoute({
    method: 'GET',
    path: '/api/knowledge/resolutions/:id',
    access: 'session',
    params: idParams,
    ...notFound,
    response: resolutionSchema,
  }),
  createResolution: defineRoute({
    method: 'POST',
    path: '/api/knowledge/resolutions',
    access: 'session',
    body: resolutionFieldsSchema.extend({ incidentId: id }),
    response: resolutionSchema,
    status: 201,
  }),
  updateResolution: defineRoute({
    method: 'PUT',
    path: '/api/knowledge/resolutions/:id',
    access: 'session',
    params: idParams,
    ...notFound,
    body: resolutionFieldsSchema.extend({ version }),
    response: resolutionSchema,
  }),
  removeResolution: defineRoute({
    method: 'DELETE',
    path: '/api/knowledge/resolutions/:id',
    access: 'session',
    params: idParams,
    ...notFound,
    response: okResponse,
  }),
  incident: defineRoute({
    method: 'GET',
    path: '/api/knowledge/incidents/:incidentId',
    access: 'session',
    params: incidentParams,
    ...notFound,
    response: z.object({
      incident: incidentFactsSchema,
      resolution: resolutionSchema.nullable(),
    }),
  }),
  similar: defineRoute({
    method: 'GET',
    path: '/api/knowledge/incidents/:incidentId/similar',
    access: 'session',
    params: incidentParams,
    ...notFound,
    response: z.object({ items: z.array(similarIncidentSchema) }),
  }),
  /** Resolved incidents nobody has documented yet, newest recovery first. */
  undocumented: defineRoute({
    method: 'GET',
    path: '/api/knowledge/undocumented',
    access: 'session',
    query: z.strictObject({ monitorId: numericId.optional() }),
    response: z.object({ incidents: z.array(incidentFactsSchema) }),
  }),
  /** Which incidents of a monitor already have a recorded solution. */
  documented: defineRoute({
    method: 'GET',
    path: '/api/knowledge/documented',
    access: 'session',
    query: z.strictObject({ monitorId: numericId }),
    response: z.object({ incidentIds: z.array(id) }),
  }),
};
