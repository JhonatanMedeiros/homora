import { z } from 'zod';
import {
  UPTIME_RANGES,
  type Dependency,
  type HostLink,
  type LinkType,
  type LinkTypeUsage,
  type ResourceLink,
  type Service,
  type ServiceStatus,
  type TagsOverview,
  type UptimeSummary,
} from '@homora/shared';
import { dto, idParams, listOf, okResponse } from './common.js';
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

export type SuggestionEvidence = {
  kind: 'config-address' | 'guest-agent' | 'docker-source';
  address?: string;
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
    response: z.looseObject({ url: z.string() }),
  }),
  list: defineRoute({
    method: 'GET',
    path: '/api/services',
    access: 'session',
    response: listOf<Service>(),
  }),
  create: defineRoute({
    method: 'POST',
    path: '/api/services',
    access: 'session',
    body: serviceFormSchema,
    response: dto<Service>(),
    status: 201,
  }),
  update: defineRoute({
    method: 'PUT',
    path: '/api/services/:id',
    access: 'session',
    params: idParams,
    ...service,
    body: serviceFormSchema,
    response: dto<Service>(),
  }),
  remove: defineRoute({
    method: 'DELETE',
    path: '/api/services/:id',
    access: 'session',
    // An unknown id answers 404 `{ deleted: false }`, so the route reads the id itself.
    params: rawId,
    response: z.looseObject({ deleted: z.boolean() }),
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
    response: z.looseObject({ host: dto<HostLink>().nullable(), hostExternal: z.boolean() }),
  }),
  pin: defineRoute({
    method: 'PUT',
    path: '/api/services/:id/pin',
    access: 'session',
    params: idParams,
    ...service,
    body: pinBodySchema,
    response: z.looseObject({ pinned: z.boolean() }),
  }),
  acknowledgements: defineRoute({
    method: 'GET',
    path: '/api/acknowledgements',
    access: 'session',
    response: dto<Record<number, Acknowledgement>>(),
  }),
  acknowledge: defineRoute({
    method: 'PUT',
    path: '/api/services/:id/acknowledgement',
    access: 'session',
    params: idParams,
    ...service,
    body: acknowledgeBodySchema,
    response: dto<Acknowledgement>(),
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
    response: z.looseObject({ allowPrivate: z.boolean() }),
  }),
  setDefaults: defineRoute({
    method: 'PUT',
    path: '/api/service-defaults',
    access: 'session',
    body: serviceDefaultsSchema,
    response: z.looseObject({ allowPrivate: z.boolean() }),
  }),
  status: defineRoute({
    method: 'GET',
    path: '/api/service-status',
    access: 'session',
    response: dto<Record<number, ServiceStatus>>(),
  }),
  failureDetails: defineRoute({
    method: 'GET',
    path: '/api/services/:id/status-detail',
    access: 'session',
    params: idParams,
    ...service,
    response: dto<FailureDetails>(),
  }),
  uptime: defineRoute({
    method: 'GET',
    path: '/api/services/uptime',
    access: 'session',
    query: uptimeQuery,
    invalid: 'invalid-query',
    response: dto<Record<number, UptimeSummary>>(),
  }),
  serviceUptime: defineRoute({
    method: 'GET',
    path: '/api/services/:id/uptime',
    access: 'session',
    // The range is checked before the id, as it always was.
    params: rawId,
    query: uptimeQuery,
    invalid: 'invalid-query',
    response: dto<UptimeSummary>(),
  }),
  setTags: defineRoute({
    method: 'PUT',
    path: '/api/services/:id/tags',
    access: 'session',
    params: idParams,
    ...service,
    body: tagsBodySchema,
    response: z.looseObject({ tags: z.array(z.string()) }),
  }),
  tags: defineRoute({
    method: 'GET',
    path: '/api/tags',
    access: 'session',
    response: dto<TagsOverview>(),
  }),
};

export const groups = {
  list: defineRoute({
    method: 'GET',
    path: '/api/groups',
    access: 'session',
    response: listOf<ServiceGroup>(),
  }),
  create: defineRoute({
    method: 'POST',
    path: '/api/groups',
    access: 'session',
    body: groupCreateSchema,
    invalid: 'invalid-group-name',
    response: dto<ServiceGroup>(),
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
    response: dto<ServiceGroup>(),
  }),
  setColumns: defineRoute({
    method: 'PUT',
    path: '/api/groups/:id/columns',
    access: 'session',
    params: idParams,
    ...group,
    body: groupColumnsSchema,
    invalid: 'invalid-columns',
    response: dto<ServiceGroup>(),
  }),
  remove: defineRoute({
    method: 'DELETE',
    path: '/api/groups/:id',
    access: 'session',
    params: idParams,
    ...group,
    response: z.looseObject({ deleted: z.literal(true) }),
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
    response: listOf<LinkTypeUsage>(),
  }),
  create: defineRoute({
    method: 'POST',
    path: '/api/link-types',
    access: 'session',
    body: linkTypeCreateSchema,
    invalid: 'invalid-link-type',
    response: dto<LinkTypeUsage>(),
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
    response: dto<LinkType>(),
  }),
  remove: defineRoute({
    method: 'DELETE',
    path: '/api/link-types/:id',
    access: 'session',
    params: idParams,
    ...linkType,
    response: z.looseObject({ deleted: z.literal(true), uses: z.number() }),
  }),
};

export const hostSuggestions = {
  list: defineRoute({
    method: 'GET',
    path: '/api/host-suggestions',
    access: 'session',
    response: dto<HostSuggestions>(),
  }),
  dismiss: defineRoute({
    method: 'PUT',
    path: '/api/services/:id/host-suggestion-dismissal',
    access: 'session',
    params: idParams,
    ...service,
    body: dismissalBodySchema,
    response: z.looseObject({ dismissed: z.boolean() }),
  }),
};

export const dependencies = {
  list: defineRoute({
    method: 'GET',
    path: '/api/service-dependencies',
    access: 'session',
    response: listOf<Dependency>(),
  }),
  add: defineRoute({
    method: 'POST',
    path: '/api/services/:id/dependencies',
    access: 'session',
    params: idParams,
    ...service,
    body: dependencyBodySchema,
    // 201 when created, 200 when it already existed.
    response: dto<Dependency>(),
  }),
  remove: defineRoute({
    method: 'DELETE',
    path: '/api/services/:id/dependencies/:other',
    access: 'session',
    // Unknown ids answer 404 `{ deleted: false }`, so the route reads them itself.
    params: z.strictObject({ id: z.string(), other: z.string() }),
    response: z.looseObject({ deleted: z.boolean() }),
  }),
};

export const resourceLinks = {
  list: defineRoute({
    method: 'GET',
    path: '/api/resource-links',
    access: 'session',
    response: listOf<ResourceLink>(),
  }),
  set: defineRoute({
    method: 'PUT',
    path: '/api/services/:id/resource-link',
    access: 'session',
    params: idParams,
    ...service,
    body: resourceLinkBodySchema,
    response: dto<ResourceLink>(),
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
