/**
 * Network devices: inventory equipment with a network profile, and what connected sources saw of
 * them. Signed-in web interface only; never public, device or agent projections.
 */
import { z } from 'zod';
import {
  DEVICE_CONFLICTS,
  DEVICE_LIMITS,
  DEVICE_LINK_TYPES,
  DEVICE_STATES,
  INVENTORY_LIMITS,
  normalizeMac,
  normalizeTag,
  TAGS_MAX_PER_SERVICE,
} from '@homora/shared';
import { okResponse } from './common.js';
import {
  inventoryNotFound,
  inventoryRef,
  inventoryUid,
  longText,
  recordVersion,
  requiredName,
  uidParams,
} from './inventory-common.js';
import { assetMonitorSchema } from './inventory-monitoring.js';
import { defineRoute } from './route.js';

const count = z.number().int().nonnegative();
const timestamp = z.number().int().nonnegative();
const linkType = z.enum(DEVICE_LINK_TYPES);
const state = z.enum(DEVICE_STATES);
const conflict = z.enum(DEVICE_CONFLICTS);
const origin = z.enum(['typed', 'observed']);

/** Built-in icons only: they travel in a file without the image behind them. */
export const deviceIcon = z.string().regex(/^(?:(?:lucide|brand):[a-z0-9-]{1,40})?$/u);
const tag = z.string().transform((value, context) => {
  const normalized = normalizeTag(value);
  if (normalized) return normalized;
  context.addIssue({ code: 'custom', message: 'invalid tag' });
  return z.NEVER;
});
const mac = z.string().transform((value, context) => {
  const normalized = normalizeMac(value);
  if (normalized) return normalized;
  context.addIssue({ code: 'custom', message: 'invalid hardware address' });
  return z.NEVER;
});

/** The network side of a record, as a person types it and as a portable file carries it. */
export const deviceProfileInput = z.strictObject({
  icon: deviceIcon.default(''),
  tags: z.array(tag).max(TAGS_MAX_PER_SERVICE).default([]),
  linkType: linkType.default('unknown'),
  macs: z.array(mac).max(DEVICE_LIMITS.macs).default([]),
  hostUid: inventoryUid.nullable().default(null),
});
export type DeviceProfileInput = z.output<typeof deviceProfileInput>;

/** Services and probes are linked on the record itself, with the inventory's monitor links. */
export const networkDeviceInput = deviceProfileInput.extend({
  name: requiredName,
  notes: longText.default(''),
});
export type NetworkDeviceInput = z.output<typeof networkDeviceInput>;

const sourceRef = z.object({ connectionId: z.number(), name: z.string() });

export const deviceAddressSchema = z.object({
  address: z.string(),
  network: inventoryRef.nullable(),
  origin,
});

export const deviceMacSchema = z.object({ mac: z.string(), randomized: z.boolean(), origin });

export const networkDeviceSchema = z.object({
  uid: z.string(),
  name: z.string(),
  icon: z.string(),
  tags: z.array(z.string()),
  linkType,
  state,
  /** What the state rests on; null when there is nothing current to rest it on. */
  stateBasis: z.enum(['source', 'monitor']).nullable(),
  conflicts: z.array(conflict),
  addresses: z.array(deviceAddressSchema),
  macs: z.array(deviceMacSchema),
  /** The latest time a source or the primary monitor had something to say. */
  lastSeen: z
    .object({ at: timestamp, origin: z.enum(['source', 'monitor']), name: z.string() })
    .nullable(),
  host: inventoryRef.nullable(),
  serviceCount: count,
});
export type NetworkDevice = z.output<typeof networkDeviceSchema>;

/**
 * `current` is inside its validity; `expired` passed it; `paused` belongs to a source whose
 * consent is off or that changed since; `ended` was replaced or unlinked.
 */
export const sightingSchema = z.object({
  id: z.number(),
  source: sourceRef,
  network: inventoryRef.nullable(),
  address: z.string().nullable(),
  mac: z.string().nullable(),
  randomized: z.boolean(),
  hostname: z.string().nullable(),
  linkType,
  presence: z.boolean(),
  firstSeenAt: timestamp,
  lastSeenAt: timestamp,
  validUntil: timestamp,
  endedAt: timestamp.nullable(),
  status: z.enum(['current', 'expired', 'paused', 'ended']),
});
export type DeviceSighting = z.output<typeof sightingSchema>;

export const networkDeviceDetailSchema = networkDeviceSchema.extend({
  version: recordVersion,
  notes: z.string(),
  /** Registered in Network, rather than equipment that was already in the inventory. */
  standalone: z.boolean(),
  services: z.array(assetMonitorSchema),
  sightings: z.array(sightingSchema),
});
export type NetworkDeviceDetail = z.output<typeof networkDeviceDetailSchema>;

const networkDeviceQuery = z.strictObject({
  q: z.string().max(INVENTORY_LIMITS.search).optional(),
  state: state.optional(),
  link: linkType.optional(),
  /** A connection whose sightings the device has, or `manual` for devices with none. */
  source: z.union([z.literal('manual'), z.string().regex(/^\d{1,12}$/u)]).optional(),
  page: z
    .union([z.number(), z.string().regex(/^\d{1,5}$/u)])
    .transform(Number)
    .pipe(z.number().int().positive())
    .optional(),
});
export type NetworkDeviceQuery = z.output<typeof networkDeviceQuery>;

export const networkDevicePageSchema = z.object({
  items: z.array(networkDeviceSchema),
  total: count,
  /** Devices before any filter, which tells an empty list from an empty search. */
  registered: count,
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
});
export type NetworkDevicePage = z.output<typeof networkDevicePageSchema>;

export const deviceSourceSchema = sourceRef.extend({
  provider: z.string(),
  /** Whether this version of Homora can collect individual devices from this kind of connection. */
  collects: z.boolean(),
  individual: z.boolean(),
  /** Sightings held now, linked or not. */
  records: count,
});
export type DeviceSource = z.output<typeof deviceSourceSchema>;

const byUid = { params: uidParams, ...inventoryNotFound } as const;
const sightingParams = z.strictObject({
  uid: inventoryUid,
  id: z.string().regex(/^\d{1,12}$/u),
});
const base = '/api/inventory/network-devices';

export const networkDeviceRoutes = {
  list: defineRoute({
    method: 'GET',
    path: base,
    access: 'session',
    query: networkDeviceQuery,
    response: networkDevicePageSchema,
  }),
  get: defineRoute({
    method: 'GET',
    path: `${base}/:uid`,
    access: 'session',
    ...byUid,
    response: networkDeviceDetailSchema,
  }),
  create: defineRoute({
    method: 'POST',
    path: base,
    access: 'session',
    body: networkDeviceInput.extend({ categoryUid: inventoryUid }),
    response: z.object({ uid: z.string() }),
    status: 201,
  }),
  /** Turns equipment that is already in the inventory into a network device. */
  adopt: defineRoute({
    method: 'POST',
    path: `${base}/:uid`,
    access: 'session',
    ...byUid,
    body: deviceProfileInput,
    response: z.object({ uid: z.string() }),
    status: 201,
  }),
  update: defineRoute({
    method: 'PUT',
    path: `${base}/:uid`,
    access: 'session',
    ...byUid,
    body: networkDeviceInput.extend({ version: recordVersion }),
    response: z.object({ uid: z.string() }),
  }),
  /** Ends the network profile and its history. The equipment record and its services stay. */
  remove: defineRoute({
    method: 'DELETE',
    path: `${base}/:uid`,
    access: 'session',
    ...byUid,
    response: okResponse,
  }),
  eraseHistory: defineRoute({
    method: 'DELETE',
    path: `${base}/:uid/sightings`,
    access: 'session',
    ...byUid,
    response: okResponse,
  }),
  link: defineRoute({
    method: 'POST',
    path: `${base}/:uid/sightings/:id/link`,
    access: 'session',
    params: sightingParams,
    ...inventoryNotFound,
    response: okResponse,
  }),
  unlink: defineRoute({
    method: 'POST',
    path: `${base}/:uid/sightings/:id/unlink`,
    access: 'session',
    params: sightingParams,
    ...inventoryNotFound,
    response: okResponse,
  }),
};

export const networkSourceRoutes = {
  list: defineRoute({
    method: 'GET',
    path: '/api/inventory/network-sources',
    access: 'session',
    response: z.object({
      sources: z.array(deviceSourceSchema),
      /** Seen by a source and not linked to any record. */
      unlinked: z.array(sightingSchema),
    }),
  }),
  set: defineRoute({
    method: 'PUT',
    path: '/api/inventory/network-sources/:id',
    access: 'session',
    params: z.strictObject({ id: z.string().regex(/^\d{1,12}$/u) }),
    ...inventoryNotFound,
    body: z.strictObject({
      individual: z.boolean(),
      /** Deletes everything collected from the connection; records and services stay. */
      erase: z.boolean().default(false),
    }),
    response: okResponse,
  }),
};
