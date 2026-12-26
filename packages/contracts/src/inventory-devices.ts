/**
 * Network devices: inventory equipment with a network profile, and what connected sources saw of
 * them. Signed-in web interface only; never public, device or agent projections.
 */
import { z } from 'zod';
import {
  ACCESS_POINT_STATES,
  CONSUMER_PERIODS,
  DEVICE_ATTENTION,
  DEVICE_BANDS,
  DEVICE_CONFLICTS,
  DEVICE_LIMITS,
  DEVICE_LINK_TYPES,
  DEVICE_TYPES,
  DEVICE_STATES,
  DEVICE_USAGE_POINTS,
  INVENTORY_LIMITS,
  NETWORK_READ_FAILURES,
  NETWORK_READING_GAPS,
  normalizeMac,
  normalizeTag,
  TAGS_MAX_PER_SERVICE,
  TOPOLOGY_MEDIA,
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
  /** What a person says the thing is. Omitted keeps what is stored; null clears it. */
  deviceType: z.enum(DEVICE_TYPES).nullable().optional(),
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
  /** What it is, for the drawing when nobody chose an icon; null when nothing says. */
  deviceType: z.enum(DEVICE_TYPES).nullable(),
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
  /** What a source says of the connection now; null without a current reading. */
  connection: z
    .object({
      source: sourceRef,
      linkType,
      accessPoint: z.string().nullable(),
      band: z.enum(DEVICE_BANDS).nullable(),
      signalDbm: z.number().int().nullable(),
      signalPercent: z.number().int().nullable(),
    })
    .nullable(),
  /**
   * What a controller currently says of the access point a person said this record is; null when
   * no current reading states that it is connected or disconnected.
   */
  accessPoint: z.object({ source: sourceRef, connected: z.boolean() }).nullable(),
  /** A link a person recorded from this device to other equipment. */
  peer: inventoryRef.extend({ medium: z.enum(TOPOLOGY_MEDIA) }).nullable(),
  attention: z.array(z.enum(DEVICE_ATTENTION)),
});
export type NetworkDevice = z.output<typeof networkDeviceSchema>;

/**
 * What the counters of one consented source measured for a device, from the history kept for at
 * most a day. It includes local traffic. A missing measurement is null, never zero, and sources
 * are never added together.
 */
export const deviceUsageSchema = z.object({
  source: sourceRef,
  /** Average of the latest five-minute block; null when the last minutes were not measured. */
  rate: z.object({ downloadBps: count, uploadBps: count, at: timestamp }).nullable(),
  /** Average bit/s of each five minutes of the last hour, oldest first; null was not measured. */
  hour: z
    .array(z.object({ downloadBps: count, uploadBps: count }).nullable())
    .length(DEVICE_USAGE_POINTS),
  dayDownloadBytes: count,
  dayUploadBytes: count,
  /** How much of the last day the totals were measured over. */
  dayCoveredMs: count,
});
export type DeviceUsage = z.output<typeof deviceUsageSchema>;

export const listedDeviceSchema = networkDeviceSchema.extend({
  /** Null when no source counts this device's traffic. */
  usage: deviceUsageSchema.nullable(),
});
export type ListedDevice = z.output<typeof listedDeviceSchema>;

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
  /** The access point's name as the source gave it, or its hardware address. */
  accessPoint: z.string().nullable(),
  band: z.enum(DEVICE_BANDS).nullable(),
  signalDbm: z.number().int().nullable(),
  signalPercent: z.number().int().nullable(),
  firstSeenAt: timestamp,
  lastSeenAt: timestamp,
  validUntil: timestamp,
  endedAt: timestamp.nullable(),
  status: z.enum(['current', 'expired', 'paused', 'ended']),
});
export type DeviceSighting = z.output<typeof sightingSchema>;

export const networkDeviceDetailSchema = listedDeviceSchema.extend({
  version: recordVersion,
  notes: z.string(),
  /** The type a person chose for this device; null leaves `deviceType` to the record. */
  statedType: z.enum(DEVICE_TYPES).nullable(),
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
  /** Only devices that need a look. */
  attention: z.literal('1').optional(),
  page: z
    .union([z.number(), z.string().regex(/^\d{1,5}$/u)])
    .transform(Number)
    .pipe(z.number().int().positive())
    .optional(),
});
export type NetworkDeviceQuery = z.output<typeof networkDeviceQuery>;

export const networkDevicePageSchema = z.object({
  items: z.array(listedDeviceSchema),
  total: count,
  /** Devices before any filter, which tells an empty list from an empty search. */
  registered: count,
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  /**
   * What each quick filter would list, within the search and source asked for. `wifi` and
   * `wired` use the typed connection type, or the one a source reports when none is typed.
   */
  counts: z.object({
    all: count,
    online: count,
    /** Devices something says are on or off now; none of the rest is a measured zero. */
    observed: count,
    wifi: count,
    wired: count,
    attention: count,
    onlineWifi: count,
    onlineWired: count,
  }),
  /** The devices that need a look, those not answering first, whatever the filters. */
  attention: z.array(inventoryRef.extend({ reasons: z.array(z.enum(DEVICE_ATTENTION)).min(1) })),
});
export type NetworkDevicePage = z.output<typeof networkDevicePageSchema>;

/** What one collection found: access points and counts, never a client. */
export const networkReadingSchema = z.object({
  observedAt: timestamp,
  /** Why it does not cover every client; empty means complete. */
  gaps: z.array(z.enum(NETWORK_READING_GAPS)),
  /** Null when the source cannot tell: unknown, not zero. `connected` needs both of the others. */
  connected: count.nullable(),
  wired: count.nullable(),
  wireless: count.nullable(),
  /** Wireless clients the source did not place on an access point. */
  unattributed: count,
  accessPoints: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      state: z.enum(ACCESS_POINT_STATES),
      clients: z.object({ '2.4': count, '5': count, '6': count, unknown: count }),
    }),
  ),
});
export type NetworkReading = z.output<typeof networkReadingSchema>;

export const deviceCollectionSchema = z.object({
  attemptedAt: timestamp,
  /** Why the last attempt gave nothing; the reading below is then an older one. */
  failure: z.enum(NETWORK_READ_FAILURES).nullable(),
  reading: networkReadingSchema.nullable(),
  /** Whether the reading is still inside its validity. */
  current: z.boolean(),
});
export type DeviceCollection = z.output<typeof deviceCollectionSchema>;

export const deviceSourceSchema = sourceRef.extend({
  provider: z.string(),
  /** Whether this version of Homora can collect individual devices from this kind of connection. */
  collects: z.boolean(),
  individual: z.boolean(),
  /** Sightings held now, linked or not. */
  records: count,
  /** Null while collection is off, and until the first attempt after it is turned on. */
  collection: deviceCollectionSchema.nullable(),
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

/** A wireless client of a source's last reading, for the Wi-Fi view. */
export const wifiClientSchema = z.object({
  id: z.number(),
  accessPointId: z.string().nullable(),
  hostname: z.string().nullable(),
  address: z.string().nullable(),
  mac: z.string().nullable(),
  band: z.enum(DEVICE_BANDS).nullable(),
  signalDbm: z.number().int().nullable(),
  signalPercent: z.number().int().nullable(),
  /** The record a person linked it to, with how it is drawn. */
  device: inventoryRef
    .extend({ icon: z.string(), deviceType: z.enum(DEVICE_TYPES).nullable() })
    .nullable(),
});
export type WifiClient = z.output<typeof wifiClientSchema>;

export const wifiSourceSchema = deviceSourceSchema.extend({ clients: z.array(wifiClientSchema) });
export type WifiSource = z.output<typeof wifiSourceSchema>;

export const networkWifiRoutes = {
  list: defineRoute({
    method: 'GET',
    path: '/api/inventory/network-wifi',
    access: 'session',
    response: z.object({ sources: z.array(wifiSourceSchema) }),
  }),
};

/** One client's traffic in the period, from its source's counters. It includes local traffic. */
export const consumerSchema = z.object({
  id: z.number(),
  hostname: z.string().nullable(),
  mac: z.string().nullable(),
  /** The record a person linked it to, with how it is drawn. */
  device: inventoryRef
    .extend({ icon: z.string(), linkType, deviceType: z.enum(DEVICE_TYPES).nullable() })
    .nullable(),
  downloadBytes: count,
  uploadBytes: count,
});
export type Consumer = z.output<typeof consumerSchema>;

export const consumerSourceSchema = deviceSourceSchema.extend({
  /**
   * `off` has no consent; `waiting` has not measured a window yet; `unreported` answered without
   * any counter.
   */
  state: z.enum(['off', 'waiting', 'unreported', 'measured']),
  /** Clients measured in the period; `items` holds the largest of them. */
  clients: count,
  items: z.array(consumerSchema),
});
export type ConsumerSource = z.output<typeof consumerSourceSchema>;

export const networkConsumerRoutes = {
  list: defineRoute({
    method: 'GET',
    path: '/api/inventory/network-consumers',
    access: 'session',
    query: z.strictObject({ period: z.enum(CONSUMER_PERIODS) }),
    invalid: 'invalid-query',
    response: z.object({
      period: z.enum(CONSUMER_PERIODS),
      sources: z.array(consumerSourceSchema),
    }),
  }),
};
