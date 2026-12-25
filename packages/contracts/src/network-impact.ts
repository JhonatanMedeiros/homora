/**
 * Which failures may share a cause, with the evidence for and against it. It names services and
 * equipment, so it is for the signed-in web interface only; no address or hardware identifier
 * is in it.
 */
import { z } from 'zod';
import {
  IMPACT_CAUSE_KINDS,
  IMPACT_CONTRARY,
  IMPACT_GAPS,
  IMPACT_NODE_STATES,
  IMPACT_NODE_TYPES,
  IMPACT_RELATIONS,
  IMPACT_STRENGTHS,
  IMPACT_SUPPORTS,
  IMPACT_UNKNOWNS,
} from '@homora/shared';
import { defineRoute } from './route.js';

const timestamp = z.number().int().nonnegative();
const count = z.number().int().nonnegative();

/** A safe name, a type, a state and the keys to navigate with. Nothing else about a thing. */
export const impactNodeSchema = z.object({
  /** Stable for a monitor or a record; only meaningful inside one report. */
  key: z.string(),
  type: z.enum(IMPACT_NODE_TYPES),
  /** Empty for the internet and the local network, which have no name of their own. */
  name: z.string(),
  state: z.enum(IMPACT_NODE_STATES),
  /** Null for what has no page of its own. */
  serviceId: z.number().int().positive().nullable(),
  assetUid: z.string().nullable(),
});
export type ImpactNode = z.output<typeof impactNodeSchema>;

const step = z.object({ relation: z.enum(IMPACT_RELATIONS), key: z.string() });
export type ImpactStep = z.output<typeof step>;

const entry = z.object({
  key: z.string(),
  /** From this node to the cause, one relation at a time. */
  path: z.array(step),
  /** The equipment it is linked to and what that runs on, as far as recorded. */
  host: z.array(step),
});
export type ImpactEntry = z.output<typeof entry>;

const evidence = <T extends z.ZodType>(code: T) =>
  z.object({
    code,
    /** The node the evidence is about, when it is about one. */
    key: z.string().nullable(),
    count: count.nullable(),
  });

export const impactCauseSchema = z.object({
  id: z.string(),
  kind: z.enum(IMPACT_CAUSE_KINDS),
  /** Every cause is an inference from the evidence listed with it. */
  confidence: z.literal('inferred'),
  strength: z.enum(IMPACT_STRENGTHS),
  key: z.string(),
  host: z.array(step),
  supporting: z.array(evidence(z.enum(IMPACT_SUPPORTS))).min(1),
  contrary: z.array(evidence(z.enum(IMPACT_CONTRARY))),
  unknown: z.array(evidence(z.enum(IMPACT_UNKNOWNS))),
  affected: z.array(entry),
  affectedTotal: count,
});
export type ImpactCause = z.output<typeof impactCauseSchema>;

export const impactReportSchema = z.object({
  generatedAt: timestamp,
  /** Null for what is failing now. */
  incidentId: z.number().int().positive().nullable(),
  /** Failing monitors examined. */
  failing: count,
  /** How many of those are held back or not checked lately, so not known to be failing now. */
  unconfirmed: count,
  causes: z.array(impactCauseSchema),
  /** Failures no recorded evidence ties to a cause. */
  unexplained: z.array(entry),
  unexplainedTotal: count,
  /** For one incident: other failures of the same moment with no recorded tie to it. */
  unrelated: count,
  nodes: z.array(impactNodeSchema),
  gaps: z.array(z.enum(IMPACT_GAPS)),
});
export type ImpactReport = z.output<typeof impactReportSchema>;

export const networkImpactRoutes = {
  get: defineRoute({
    method: 'GET',
    path: '/api/inventory/impact',
    access: 'session',
    query: z.strictObject({
      /** One recorded incident; without it, what is failing now. */
      incident: z
        .string()
        .regex(/^[1-9]\d{0,11}$/u)
        .optional(),
    }),
    invalid: 'invalid-query',
    response: impactReportSchema,
    errors: ['incident-not-found'],
  }),
};
