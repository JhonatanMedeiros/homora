import { z } from 'zod';
import { UPTIME_RANGES, type HostLink, type ServiceStatus } from '@homora/shared';
import { idParams, okResponse } from './common.js';
import {
  acknowledgementSchema,
  dependencySchema,
  failureDetailsSchema,
  hostSuggestionsSchema,
  linkTypeSchema,
  linkTypeUsageSchema,
  resourceLinkSchema,
  serviceGroupSchema,
  serviceSchema,
  serviceStatusSchema,
  tagsOverviewSchema,
  uptimeSummarySchema,
} from './service-responses.js';
import { defineRoute } from './route.js';
import {
  acknowledgeBodySchema,
  dependencyBodySchema,
  dismissalBodySchema,
  groupColumnsSchema,
  groupCreateSchema,
  groupNameSchema,
  groupOrderSchema,
  hostBodySchema,
  hostLinkSchema,
  linkTypeCreateSchema,
  linkTypeUpdateSchema,
  pinBodySchema,
  resourceLinkBodySchema,
  serviceDefaultsSchema,
  serviceFormSchema,
  serviceOrderSchema,
  tagsBodySchema,
} from './service-schemas.js';

/** A group of cards on a page of the Home. */
export type ServiceGroup = {
  id: number;
  name: string;
  position: number;
  /** Page (tab of the Home) the group is on; null before pages existed. */
  pageId?: number | null;
  /** Grid columns on wide viewports (1 to 6); null falls back to automatic responsive grid. */
  columns?: number | null;
};

/** What a person marked as seen on a card: an incident, or a mute until a time. */
export type Acknowledgement = {
  incidentId: number | null;
  acknowledgedAt: number;
  mutedUntil: number | null;
};

export type FailureCheck = Pick<ServiceStatus, 'status' | 'reason' | 'httpStatus' | 'latencyMs'> & {
  observedAt: number;
};
/** Recent failed checks of a card and how long it has been failing. */
export type FailureDetails = {
  recent: FailureCheck[];
  failingSince: number | null;
  failingSinceIsApproximate: boolean;
  lastSuccess: { observedAt: number; latencyMs: number | null } | null;
};

/** Primary URL, or the extra link whose address matched a guest. */
export type SuggestionEvidenceOrigin = { kind: 'url' } | { kind: 'link'; label: string };
export type SuggestionEvidence = {
  kind: 'config-address' | 'guest-agent' | 'docker-source';
  address?: string;
  /** Absent for `docker-source`, which is not an address match. */
  origin?: SuggestionEvidenceOrigin;
};
export type SuggestionCandidate = {
  host: HostLink;
  name: string;
  status: string;
  strength: 'strong' | 'medium';
  evidence: SuggestionEvidence[];
  ambiguous: boolean;
};
/** Guests a card may run on, from the connected infrastructure. */
export type CardSuggestion = { serviceId: number; candidates: SuggestionCandidate[] };
export type HostSuggestions = {
  suggestions: CardSuggestion[];
  /** Connections that could not be read; their guests are missing from the suggestions. */
  unavailableConnections: number[];
};

const service = { invalidParams: { status: 404, code: 'service-not-found' } } as const;
const group = { invalidParams: { status: 404, code: 'group-not-found' } } as const;
/** Path parameters that a route checks itself, to keep the order of its answers. */
const rawId = z.strictObject({ id: z.string() });
const uptimeQuery = z.object({ range: z.enum(UPTIME_RANGES).optional() });

export const services = {
  openAlias: defineRoute({
    method: 'GET',
    path: '/api/go/:alias',
    access: 'session',
    params: z.strictObject({ alias: z.string() }),
    response: z.object({ url: z.string() }),
  }),
  list: defineRoute({
    method: 'GET',
    path: '/api/services',
    access: 'session',
    response: z.array(serviceSchema),
  }),
  create: defineRoute({
    method: 'POST',
    path: '/api/services',
    access: 'session',
    body: serviceFormSchema,
    response: serviceSchema,
    status: 201,
  }),
  update: defineRoute({
    method: 'PUT',
    path: '/api/services/:id',
    access: 'session',
    params: idParams,
    ...service,
    body: serviceFormSchema,
    response: serviceSchema,
  }),
  remove: defineRoute({
    method: 'DELETE',
    path: '/api/services/:id',
    access: 'session',
    // An unknown id answers 404 `{ deleted: false }`, so the route reads the id itself.
    params: rawId,
    response: z.object({ deleted: z.boolean() }),
  }),
  order: defineRoute({
    method: 'PUT',
    path: '/api/services/order',
    access: 'session',
    body: serviceOrderSchema,
    invalid: 'invalid-card-order',
    response: okResponse,
  }),
  setHost: defineRoute({
    method: 'PUT',
    path: '/api/services/:id/host',
    access: 'session',
    params: idParams,
    ...service,
    body: hostBodySchema,
    response: z.object({ host: hostLinkSchema.nullable(), hostExternal: z.boolean() }),
  }),
  pin: defineRoute({
    method: 'PUT',
    path: '/api/services/:id/pin',
    access: 'session',
    params: idParams,
    ...service,
    body: pinBodySchema,
    response: z.object({ pinned: z.boolean() }),
  }),
  acknowledgements: defineRoute({
    method: 'GET',
    path: '/api/acknowledgements',
    access: 'session',
    response: z.record(z.number(), acknowledgementSchema),
  }),
  acknowledge: defineRoute({
    method: 'PUT',
    path: '/api/services/:id/acknowledgement',
    access: 'session',
    params: idParams,
    ...service,
    body: acknowledgeBodySchema,
    response: acknowledgementSchema,
  }),
  clearAcknowledgement: defineRoute({
    method: 'DELETE',
    path: '/api/services/:id/acknowledgement',
    access: 'session',
    params: idParams,
    ...service,
    response: null,
  }),
  defaults: defineRoute({
    method: 'GET',
    path: '/api/service-defaults',
    access: 'session',
    response: z.object({ allowPrivate: z.boolean() }),
  }),
  setDefaults: defineRoute({
    method: 'PUT',
    path: '/api/service-defaults',
    access: 'session',
    body: serviceDefaultsSchema,
    response: z.object({ allowPrivate: z.boolean() }),
  }),
  status: defineRoute({
    method: 'GET',
    path: '/api/service-status',
    access: 'session',
    response: z.record(z.number(), serviceStatusSchema),
  }),
  failureDetails: defineRoute({
    method: 'GET',
    path: '/api/services/:id/status-detail',
    access: 'session',
    params: idParams,
    ...service,
    response: failureDetailsSchema,
  }),
  uptime: defineRoute({
    method: 'GET',
    path: '/api/services/uptime',
    access: 'session',
    query: uptimeQuery,
    invalid: 'invalid-query',
    response: z.record(z.number(), uptimeSummarySchema),
  }),
  serviceUptime: defineRoute({
    method: 'GET',
    path: '/api/services/:id/uptime',
    access: 'session',
    // The range is checked before the id, as it always was.
    params: rawId,
    query: uptimeQuery,
    invalid: 'invalid-query',
    response: uptimeSummarySchema,
  }),
  setTags: defineRoute({
    method: 'PUT',
    path: '/api/services/:id/tags',
    access: 'session',
    params: idParams,
    ...service,
    body: tagsBodySchema,
    response: z.object({ tags: z.array(z.string()) }),
  }),
  tags: defineRoute({
    method: 'GET',
    path: '/api/tags',
    access: 'session',
    response: tagsOverviewSchema,
  }),
};

export const groups = {
  list: defineRoute({
    method: 'GET',
    path: '/api/groups',
    access: 'session',
    response: z.array(serviceGroupSchema),
  }),
  create: defineRoute({
    method: 'POST',
    path: '/api/groups',
    access: 'session',
    body: groupCreateSchema,
    invalid: 'invalid-group-name',
    response: serviceGroupSchema,
    status: 201,
  }),
  rename: defineRoute({
    method: 'PUT',
    path: '/api/groups/:id',
    access: 'session',
    params: idParams,
    ...group,
    body: groupNameSchema,
    invalid: 'invalid-group-name',
    response: serviceGroupSchema,
  }),
  setColumns: defineRoute({
    method: 'PUT',
    path: '/api/groups/:id/columns',
    access: 'session',
    params: idParams,
    ...group,
    body: groupColumnsSchema,
    invalid: 'invalid-columns',
    response: serviceGroupSchema,
  }),
  remove: defineRoute({
    method: 'DELETE',
    path: '/api/groups/:id',
    access: 'session',
    params: idParams,
    ...group,
    response: z.object({ deleted: z.literal(true) }),
  }),
  order: defineRoute({
    method: 'PUT',
    path: '/api/groups/order',
    access: 'session',
    body: groupOrderSchema,
    invalid: 'invalid-group-order',
    response: okResponse,
  }),
};

const linkType = { invalidParams: { status: 404, code: 'link-type-not-found' } } as const;
export const linkTypes = {
  list: defineRoute({
    method: 'GET',
    path: '/api/link-types',
    access: 'session',
    response: z.array(linkTypeUsageSchema),
  }),
  create: defineRoute({
    method: 'POST',
    path: '/api/link-types',
    access: 'session',
    body: linkTypeCreateSchema,
    invalid: 'invalid-link-type',
    response: linkTypeUsageSchema,
    status: 201,
  }),
  update: defineRoute({
    method: 'PUT',
    path: '/api/link-types/:id',
    access: 'session',
    params: idParams,
    ...linkType,
    body: linkTypeUpdateSchema,
    invalid: 'invalid-link-type',
    response: linkTypeSchema,
  }),
  remove: defineRoute({
    method: 'DELETE',
    path: '/api/link-types/:id',
    access: 'session',
    params: idParams,
    ...linkType,
    response: z.object({ deleted: z.literal(true), uses: z.number() }),
  }),
};

export const hostSuggestions = {
  list: defineRoute({
    method: 'GET',
    path: '/api/host-suggestions',
    access: 'session',
    response: hostSuggestionsSchema,
  }),
  dismiss: defineRoute({
    method: 'PUT',
    path: '/api/services/:id/host-suggestion-dismissal',
    access: 'session',
    params: idParams,
    ...service,
    body: dismissalBodySchema,
    response: z.object({ dismissed: z.boolean() }),
  }),
};

export const dependencies = {
  list: defineRoute({
    method: 'GET',
    path: '/api/service-dependencies',
    access: 'session',
    response: z.array(dependencySchema),
  }),
  add: defineRoute({
    method: 'POST',
    path: '/api/services/:id/dependencies',
    access: 'session',
    params: idParams,
    ...service,
    body: dependencyBodySchema,
    // 201 when created, 200 when it already existed.
    response: dependencySchema,
  }),
  remove: defineRoute({
    method: 'DELETE',
    path: '/api/services/:id/dependencies/:other',
    access: 'session',
    // Unknown ids answer 404 `{ deleted: false }`, so the route reads them itself.
    params: z.strictObject({ id: z.string(), other: z.string() }),
    response: z.object({ deleted: z.boolean() }),
  }),
};

export const resourceLinks = {
  list: defineRoute({
    method: 'GET',
    path: '/api/resource-links',
    access: 'session',
    response: z.array(resourceLinkSchema),
  }),
  set: defineRoute({
    method: 'PUT',
    path: '/api/services/:id/resource-link',
    access: 'session',
    params: idParams,
    ...service,
    body: resourceLinkBodySchema,
    response: resourceLinkSchema,
  }),
  remove: defineRoute({
    method: 'DELETE',
    path: '/api/services/:id/resource-link',
    access: 'session',
    params: idParams,
    ...service,
    response: okResponse,
  }),
};
