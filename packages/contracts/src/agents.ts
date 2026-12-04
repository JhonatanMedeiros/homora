import { z } from 'zod';
import type { CoreAgentScope } from '@homora/shared';
import { anyOf, dto, okResponse } from './common.js';
import { defineRoute } from './route.js';

/** Proposal and agent ids are opaque 32-digit hexadecimal strings. */
export const opaqueIdSchema = z.string().regex(/^[0-9a-f]{32}$/);
export const proposalReviewSchema = z.object({ approve: z.boolean() }).strict();

/**
 * Proposals carry the change of their kind; the review screen checks each kind it shows, so the
 * contract passes them through.
 */
const proposalData = anyOf<unknown>();
const proposal = { invalidParams: { status: 404, code: 'proposal-unavailable' } } as const;
const agent = { invalidParams: { status: 404, code: 'identity-not-found' } } as const;
const proposalParams = z.strictObject({ id: opaqueIdSchema });
/** Path parameters that a route checks after the session, to keep the order of its answers. */
const rawId = z.strictObject({ id: z.string() });
const stateResponse = z.looseObject({ state: z.string() });

/** Agent identities and the proposals people review (ADR 0049). Agents never review their own. */
export const agents = {
  list: defineRoute({
    method: 'GET',
    path: '/api/agents',
    access: 'session',
    response: proposalData,
  }),
  /** The token is shown once. Scopes include those the installed integrations declare. */
  issue: defineRoute({
    method: 'POST',
    path: '/api/agents',
    access: 'session',
    body: dto<{ name: string; scopes: (CoreAgentScope | string)[] }>(),
    invalid: 'identity-invalid',
    response: proposalData,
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
    response: z.looseObject({ token: z.string() }),
  }),
};

export const proposals = {
  list: defineRoute({
    method: 'GET',
    path: '/api/proposals',
    access: 'session',
    response: proposalData,
  }),
  settings: defineRoute({
    method: 'GET',
    path: '/api/proposal-settings',
    access: 'session',
    response: z.looseObject({ ttlMinutes: z.number() }),
  }),
  setSettings: defineRoute({
    method: 'PUT',
    path: '/api/proposal-settings',
    access: 'session',
    body: z.object({ ttlMinutes: z.number().int().min(1).max(120) }).strict(),
    response: z.looseObject({ ttlMinutes: z.number() }),
  }),
  recreate: defineRoute({
    method: 'POST',
    path: '/api/proposals/:id/recreate',
    access: 'session',
    params: rawId,
    response: proposalData,
    status: 201,
  }),
  refreshStale: defineRoute({
    method: 'POST',
    path: '/api/proposals/refresh-stale',
    access: 'session',
    response: proposalData,
  }),
  refresh: defineRoute({
    method: 'POST',
    path: '/api/proposals/:id/refresh',
    access: 'session',
    params: rawId,
    response: proposalData,
  }),
  review: defineRoute({
    method: 'POST',
    path: '/api/proposals/:id/review',
    access: 'session',
    params: proposalParams,
    ...proposal,
    body: proposalReviewSchema,
    invalid: 'invalid-decision',
    response: proposalData,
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
  undoBatch: defineRoute({
    method: 'POST',
    path: '/api/proposal-batches/:id/undo',
    access: 'session',
    params: proposalParams,
    ...proposal,
    response: stateResponse,
  }),
};
