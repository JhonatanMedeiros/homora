/** Monitor links and reviewed suggestions from connected sources. Signed-in web interface only. */
import { z } from 'zod';
import { INVENTORY_LIMITS } from '@homora/shared';
import { numericId, okResponse } from './common.js';
import {
  inventoryNotFound,
  inventoryRef,
  inventoryUid,
  recordVersion,
  requiredName,
  uidParams,
} from './inventory-common.js';
import { assetSchema } from './inventory.js';
import { defineRoute } from './route.js';

const monitorId = z.number().int().positive();
const availability = z.enum(['available', 'unavailable', 'unknown']);
const monitorKind = z.enum(['service', 'probe']);

export const assetMonitorSchema = z.object({
  monitorId,
  name: z.string(),
  kind: monitorKind,
  primary: z.boolean(),
  status: availability,
  /** The last check is too old to say anything about now. */
  stale: z.boolean(),
  checkedAt: z.string().nullable(),
});
export type AssetMonitor = z.output<typeof assetMonitorSchema>;

export const assetAvailabilitySchema = z.object({
  assetUid: z.string(),
  monitorName: z.string(),
  status: availability,
  stale: z.boolean(),
  checkedAt: z.string().nullable(),
});
export type AssetAvailability = z.output<typeof assetAvailabilitySchema>;

const monitorLinks = z.object({ monitors: z.array(assetMonitorSchema) });
const byUid = { params: uidParams, ...inventoryNotFound } as const;

export const inventoryMonitorRoutes = {
  choices: defineRoute({
    method: 'GET',
    path: '/api/inventory/monitors',
    access: 'session',
    response: z.object({
      monitors: z.array(z.object({ id: monitorId, name: z.string(), kind: monitorKind })),
    }),
  }),
  availability: defineRoute({
    method: 'GET',
    path: '/api/inventory/availability',
    access: 'session',
    response: z.object({ items: z.array(assetAvailabilitySchema) }),
  }),
  equipment: defineRoute({
    method: 'GET',
    path: '/api/inventory/monitor-equipment',
    access: 'session',
    response: z.object({
      items: z.array(z.object({ monitorId, assetUid: z.string(), assetName: z.string() })),
    }),
  }),
  links: defineRoute({
    method: 'GET',
    path: '/api/inventory/assets/:uid/monitors',
    access: 'session',
    ...byUid,
    response: monitorLinks,
  }),
  setLinks: defineRoute({
    method: 'PUT',
    path: '/api/inventory/assets/:uid/monitors',
    access: 'session',
    ...byUid,
    body: z.strictObject({
      version: recordVersion,
      links: z
        .array(z.strictObject({ monitorId: numericId, primary: z.boolean() }))
        .max(INVENTORY_LIMITS.monitorLinks),
    }),
    response: monitorLinks,
  }),
};

export const SUGGESTION_FIELDS = ['name', 'memory'] as const;
export type SuggestionField = (typeof SUGGESTION_FIELDS)[number];

/** The integration type, such as the hypervisor or monitoring hub it came from. */
const provider = z.string();
const externalId = z.string().min(1).max(200);
const identity = { connectionId: numericId, externalId };

export const suggestionSchema = z.object({
  externalId,
  label: z.string(),
  /** A node is a machine; a guest is virtual; a system is whatever runs a monitoring agent. */
  nature: z.enum(['node', 'guest', 'system']),
  state: z.string(),
  status: z.enum(['new', 'linked', 'dismissed']),
  asset: inventoryRef.nullable(),
  /** Records with the same name. Offered for review, never chosen automatically. */
  matches: z.array(inventoryRef),
  /** More than one record, or more than one source item, carries this name. */
  ambiguous: z.boolean(),
  fields: z.array(
    z.object({
      field: z.enum(SUGGESTION_FIELDS),
      current: z.string().nullable(),
      proposed: z.string(),
    }),
  ),
  /** Identifies exactly what was shown, so a change at the source refuses the confirmation. */
  fingerprint: z.string(),
});
export type Suggestion = z.output<typeof suggestionSchema>;

export const suggestionSourceSchema = z.object({
  connectionId: z.number(),
  name: z.string(),
  provider,
  /** `empty` usually means missing read permissions, so nothing is reported as removed. */
  state: z.enum(['ok', 'empty', 'offline']),
  observedAt: z.number(),
  suggestions: z.array(suggestionSchema),
  /** Approved links whose item the source no longer lists. */
  missing: z.array(z.object({ externalId: z.string(), label: z.string(), asset: inventoryRef })),
});
export type SuggestionSource = z.output<typeof suggestionSourceSchema>;

const applyInput = z.strictObject({
  ...identity,
  fingerprint: z.string().max(64),
  action: z.enum(['create', 'link', 'update']),
  assetUid: inventoryUid.optional(),
  name: requiredName.optional(),
  categoryUid: inventoryUid.optional(),
  /** Only the fields a person ticked are written. */
  fields: z.array(z.enum(SUGGESTION_FIELDS)).max(SUGGESTION_FIELDS.length),
  /** The person says this item is, or runs on, that physical equipment. */
  confirmPhysical: z.boolean(),
});
export type SuggestionApply = z.output<typeof applyInput>;

export const assetSourceSchema = z.object({
  connectionId: z.number(),
  connectionName: z.string(),
  provider,
  externalId: z.string(),
  label: z.string(),
  observedAt: z.number(),
  approvedAt: z.number(),
  /** The connection was edited after the approval. */
  stale: z.boolean(),
});
export type AssetSource = z.output<typeof assetSourceSchema>;

export const inventorySuggestionRoutes = {
  list: defineRoute({
    method: 'GET',
    path: '/api/inventory/suggestions',
    access: 'session',
    response: z.object({ sources: z.array(suggestionSourceSchema) }),
  }),
  apply: defineRoute({
    method: 'POST',
    path: '/api/inventory/suggestions/apply',
    access: 'session',
    invalidParams: inventoryNotFound.invalidParams,
    body: applyInput,
    response: assetSchema,
  }),
  dismiss: defineRoute({
    method: 'POST',
    path: '/api/inventory/suggestions/dismiss',
    access: 'session',
    body: z.strictObject({ ...identity, dismissed: z.boolean() }),
    response: okResponse,
  }),
  sources: defineRoute({
    method: 'GET',
    path: '/api/inventory/assets/:uid/sources',
    access: 'session',
    ...byUid,
    response: z.object({ sources: z.array(assetSourceSchema) }),
  }),
  unlink: defineRoute({
    method: 'POST',
    path: '/api/inventory/assets/:uid/sources/unlink',
    access: 'session',
    ...byUid,
    body: z.strictObject(identity),
    response: okResponse,
  }),
};
