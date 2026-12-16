import { z } from 'zod';
import { AUTO_APPROVAL_CATEGORIES, CORE_AGENT_SCOPES } from '@homora/shared';
import { integrationAgentScopeIds } from '@homora/integrations';
import { okResponse, shaped } from './common.js';
import { defineRoute } from './route.js';

/** Proposal and agent ids are opaque 32-digit hexadecimal strings. */
export const opaqueIdSchema = z.string().regex(/^[0-9a-f]{32}$/);
export const proposalReviewSchema = z.object({ approve: z.boolean() }).strict();

/** Existing tokens retain their permissions; new domains require explicit grants. */
export const AGENT_SCOPES = [...CORE_AGENT_SCOPES, ...integrationAgentScopeIds] as const;
export type AgentScope = (typeof AGENT_SCOPES)[number];

/** A proposal an action created or renewed; the browser lists them again to show them. */
const proposalState = z.object({ id: z.string(), state: z.string() });
const proposal = { invalidParams: { status: 404, code: 'proposal-unavailable' } } as const;
const agent = { invalidParams: { status: 404, code: 'identity-not-found' } } as const;
const proposalParams = z.strictObject({ id: opaqueIdSchema });
/** Path parameters that a route checks after the session, to keep the order of its answers. */
const rawId = z.strictObject({ id: z.string() });
const stateResponse = z.object({ state: z.string() });
/** The categories of an agent's proposals that apply without review (ADR 0048). */
const autoApprovalPolicy = z.object({
  categories: z.array(z.enum(AUTO_APPROVAL_CATEGORIES)),
});

/** An agent identity as the web lists it; the token is never listed. */
export type AgentIdentity = {
  id: string;
  name: string;
  /** JSON array of scopes, as stored. */
  scopes: string;
  revokedAt: number | null;
  /** Epoch ms; older API responses may omit it. */
  createdAt?: number;
};

/** A proposal as the review screen lists it; `diff` is the JSON change of its kind. */
export type ProposalSummary = {
  id: string;
  diff: string;
  expiresAt: number;
  state: string;
  author: string;
  batchId?: string | null;
  createdAt?: number;
  /** Why a stale proposal cannot be approved as it is. */
  staleReason?: 'config-changed' | 'target-gone' | 'batch' | 'agent' | 'recreate';
  /** When the proposal was last re-based on the current configuration. */
  refreshedAt?: number | null;
  /** When it was approved, rejected, withdrawn or expired. */
  reviewedAt?: number | null;
  /** Applied by the agent's auto-approval policy, without a person (ADR 0048). */
  autoApproved?: boolean;
};

/** What Undo of an approved change would do now: `superseded` means a newer change is in the way. */
export const REVERT_PREVIEWS = [
  'clean',
  'reverted',
  'superseded',
  'unsupported',
  'unavailable',
] as const;
export type RevertPreview = (typeof REVERT_PREVIEWS)[number];

const proposalSummary = shaped<ProposalSummary>()(
  z.object({
    id: z.string(),
    diff: z.string(),
    expiresAt: z.number(),
    state: z.string(),
    author: z.string(),
    batchId: z.string().nullable().optional(),
    createdAt: z.number().optional(),
    staleReason: z.enum(['config-changed', 'target-gone', 'batch', 'agent', 'recreate']).optional(),
    refreshedAt: z.number().nullable().optional(),
    reviewedAt: z.number().nullable().optional(),
    autoApproved: z.boolean().optional(),
  }),
);

/** Agent identities and the proposals people review (ADR 0049). Agents never review their own. */
export const agents = {
  list: defineRoute({
    method: 'GET',
    path: '/api/agents',
    access: 'session',
    response: z.array(
      shaped<AgentIdentity>()(
        z.object({
          id: z.string(),
          name: z.string(),
          scopes: z.string(),
          revokedAt: z.number().nullable(),
          createdAt: z.number().optional(),
        }),
      ),
    ),
  }),
  /** The token is shown once. Scopes include those the installed integrations declare. */
  issue: defineRoute({
    method: 'POST',
    path: '/api/agents',
    access: 'session',
    body: z
      .object({
        name: z.string().trim().min(1).max(80),
        scopes: z.array(z.enum(AGENT_SCOPES)).min(1).max(AGENT_SCOPES.length),
      })
      .strict(),
    invalid: 'identity-invalid',
    response: z.object({ id: z.string(), name: z.string(), token: z.string() }),
    status: 201,
  }),
  revoke: defineRoute({
    method: 'POST',
    path: '/api/agents/:id/revoke',
    access: 'session',
    params: proposalParams,
    ...agent,
    response: okResponse,
  }),
  rotate: defineRoute({
    method: 'POST',
    path: '/api/agents/:id/rotate',
    access: 'session',
    params: proposalParams,
    ...agent,
    response: z.object({ token: z.string() }),
  }),
  /** Only a person reads or changes it; agents have no route or tool for it. */
  autoApproval: defineRoute({
    method: 'GET',
    path: '/api/agents/:id/auto-approval',
    access: 'session',
    params: proposalParams,
    ...agent,
    response: autoApprovalPolicy,
  }),
  setAutoApproval: defineRoute({
    method: 'PUT',
    path: '/api/agents/:id/auto-approval',
    access: 'session',
    params: proposalParams,
    ...agent,
    body: z
      .object({
        categories: z.array(z.enum(AUTO_APPROVAL_CATEGORIES)).max(AUTO_APPROVAL_CATEGORIES.length),
      })
      .strict(),
    response: autoApprovalPolicy,
  }),
};

export const proposals = {
  list: defineRoute({
    method: 'GET',
    path: '/api/proposals',
    access: 'session',
    response: z.array(proposalSummary),
  }),
  settings: defineRoute({
    method: 'GET',
    path: '/api/proposal-settings',
    access: 'session',
    response: z.object({ ttlMinutes: z.number() }),
  }),
  setSettings: defineRoute({
    method: 'PUT',
    path: '/api/proposal-settings',
    access: 'session',
    body: z.object({ ttlMinutes: z.number().int().min(1).max(120) }).strict(),
    response: z.object({ ttlMinutes: z.number() }),
  }),
  recreate: defineRoute({
    method: 'POST',
    path: '/api/proposals/:id/recreate',
    access: 'session',
    params: rawId,
    response: z.object({
      // Each `diff` is the change of its proposal's kind, as the agent proposed it.
      proposals: z.array(proposalState.extend({ expiresAt: z.number(), diff: z.unknown() })),
      batchId: z.string().nullable(),
    }),
    status: 201,
  }),
  refreshStale: defineRoute({
    method: 'POST',
    path: '/api/proposals/refresh-stale',
    access: 'session',
    response: z.object({ refreshed: z.number() }),
  }),
  refresh: defineRoute({
    method: 'POST',
    path: '/api/proposals/:id/refresh',
    access: 'session',
    params: rawId,
    response: proposalState,
  }),
  review: defineRoute({
    method: 'POST',
    path: '/api/proposals/:id/review',
    access: 'session',
    params: proposalParams,
    ...proposal,
    body: proposalReviewSchema,
    invalid: 'invalid-decision',
    // Approving an agent proposal issues its identity: the token is shown once.
    response: z.object({
      state: z.string(),
      agentId: z.string().optional(),
      token: z.string().optional(),
    }),
  }),
  reviewBatch: defineRoute({
    method: 'POST',
    path: '/api/proposal-batches/:id/review',
    access: 'session',
    params: proposalParams,
    ...proposal,
    body: proposalReviewSchema,
    invalid: 'invalid-decision',
    response: stateResponse,
  }),
  undo: defineRoute({
    method: 'POST',
    path: '/api/proposals/:id/undo',
    access: 'session',
    params: proposalParams,
    ...proposal,
    response: stateResponse,
  }),
  /** Undoes an approved agent change: the inbox action after an auto-approval (ADR 0048). */
  revert: defineRoute({
    method: 'POST',
    path: '/api/proposals/:id/revert',
    access: 'session',
    params: proposalParams,
    ...proposal,
    response: z.object({ state: z.literal('reverted'), proposalId: z.string() }),
  }),
  /** A read-only dry run of `revert`: nothing is saved. */
  revertPreview: defineRoute({
    method: 'GET',
    path: '/api/proposals/:id/revert-preview',
    access: 'session',
    params: proposalParams,
    ...proposal,
    response: z.object({ status: z.enum(REVERT_PREVIEWS) }),
  }),
  undoBatch: defineRoute({
    method: 'POST',
    path: '/api/proposal-batches/:id/undo',
    access: 'session',
    params: proposalParams,
    ...proposal,
    response: stateResponse,
  }),
};
