/**
 * The network topology: links the inventory, the service records, sources and people describe,
 * as they stand now. Signed-in web interface only; never public, device or agent projections.
 */
import { z } from 'zod';
import {
  DEVICE_BANDS,
  DEVICE_CONFLICTS,
  DEVICE_LINK_TYPES,
  DEVICE_TYPES,
  INVENTORY_LIMITS,
  TOPOLOGY_CONFIRMATIONS,
  TOPOLOGY_CONFLICTS,
  TOPOLOGY_LINK_KINDS,
  TOPOLOGY_MEDIA,
  TOPOLOGY_NODE_KINDS,
  TOPOLOGY_NODE_STATUSES,
  TOPOLOGY_ORIGINS,
  TOPOLOGY_SOURCE_STATES,
  TOPOLOGY_VIEWS,
} from '@homora/shared';
import { okResponse } from './common.js';
import { inventoryNotFound, inventoryUid, shortText } from './inventory-common.js';
import { defineRoute } from './route.js';

const timestamp = z.number().int().nonnegative();

export const topologyNodeSchema = z.object({
  /** Stable across reads, and meaningless outside one answer's links. */
  id: z.string(),
  kind: z.enum(TOPOLOGY_NODE_KINDS),
  name: z.string(),
  /** A subnet's range, a VLAN's tag and network. */
  detail: z.string().nullable(),
  /** The record the node is, for devices, equipment, subnets and VLANs. */
  uid: z.string().nullable(),
  serviceId: z.number().int().positive().nullable(),
  /**
   * The access points a source reports that this node is: one until a person says which record
   * they are, and more than one for a record with several.
   */
  accessPoints: z.array(
    z.object({
      connectionId: z.number(),
      key: z.string(),
      name: z.string(),
      /** The manual link that says which record it is, to end it. */
      linkId: z.number().nullable(),
    }),
  ),
  icon: z.string(),
  /** What the record says it is, and how its network device connects; null without either. */
  deviceType: z.enum(DEVICE_TYPES).nullable(),
  linkType: z.enum(DEVICE_LINK_TYPES).nullable(),
  status: z.enum(TOPOLOGY_NODE_STATUSES).nullable(),
  /** Disagreements the device view already reports about this record. */
  conflicts: z.array(z.enum(DEVICE_CONFLICTS)),
  /** Wireless clients on this access point that no record claims. */
  unregistered: z.number().int().nonnegative(),
});
export type TopologyNode = z.output<typeof topologyNodeSchema>;

export const topologyLinkSchema = z.object({
  id: z.string(),
  from: z.string(),
  to: z.string(),
  kind: z.enum(TOPOLOGY_LINK_KINDS),
  origin: z.enum(TOPOLOGY_ORIGINS),
  confirmation: z.enum(TOPOLOGY_CONFIRMATIONS),
  /** The connection that reports it. */
  source: z.object({ connectionId: z.number(), name: z.string() }).nullable(),
  /**
   * A time from which this is known to hold; null when the record keeps none. It says nothing
   * about any earlier time.
   */
  since: timestamp.nullable(),
  /**
   * For what a source reports: since when it has listed the same access point or address. It dates
   * the source's item, never the link to a record or subnet, which a person may have said later.
   */
  reportedSince: timestamp.nullable(),
  /** When it last did, and until when that counts as current. */
  seenAt: timestamp.nullable(),
  validUntil: timestamp.nullable(),
  stale: z.boolean(),
  label: z.string(),
  band: z.enum(DEVICE_BANDS).nullable(),
  /** The signal of the reading behind a wireless link a source reports; null when it states none. */
  signalDbm: z.number().int().nullable(),
  signalPercent: z.number().int().nullable(),
  /**
   * The counters of the device at one end, as the latest five-minute average, only when this is
   * the one physical link it has, so nothing else could be carrying them. Download is what that
   * device received. Null is not measured. It includes local traffic.
   */
  traffic: z
    .object({
      /** The id of the node the counters belong to. */
      node: z.string(),
      downloadBps: z.number().int().nonnegative(),
      uploadBps: z.number().int().nonnegative(),
      at: timestamp,
      source: z.object({ connectionId: z.number(), name: z.string() }),
    })
    .nullable(),
  /** The manual link to end, when this is one. */
  linkId: z.number().nullable(),
  conflicts: z.array(z.enum(TOPOLOGY_CONFLICTS)),
});
export type TopologyLink = z.output<typeof topologyLinkSchema>;

export const topologySchema = z.object({
  view: z.enum(TOPOLOGY_VIEWS),
  generatedAt: timestamp,
  nodes: z.array(topologyNodeSchema),
  links: z.array(topologyLinkSchema),
  /**
   * Manual links of this view that were ended: what held, and between which times. For an
   * `access-point` entry, `toName` is the connection that reported the access point.
   */
  ended: z.array(
    z.object({
      linkId: z.number(),
      fromName: z.string(),
      toName: z.string(),
      kind: z.enum([...TOPOLOGY_LINK_KINDS, 'access-point']),
      label: z.string(),
      since: timestamp,
      until: timestamp,
    }),
  ),
  sources: z.array(
    z.object({
      connectionId: z.number(),
      name: z.string(),
      state: z.enum(TOPOLOGY_SOURCE_STATES),
      /** Its last reading does not cover every client. */
      partial: z.boolean(),
      observedAt: timestamp.nullable(),
    }),
  ),
  /** Reported addresses that fall in more than one recorded subnet, so none was chosen. */
  ambiguousAddresses: z.number().int().nonnegative(),
});
export type Topology = z.output<typeof topologySchema>;

const label = shortText.default('');

/**
 * A manual link from a record; `access-point` says the record is that access point, and `internet`
 * that the internet enters there.
 */
export const topologyLinkInput = z.strictObject({
  fromUid: inventoryUid,
  to: z.discriminatedUnion('type', [
    z.strictObject({
      type: z.literal('device'),
      uid: inventoryUid,
      medium: z.enum(TOPOLOGY_MEDIA),
    }),
    z.strictObject({ type: z.literal('subnet'), uid: inventoryUid }),
    z.strictObject({ type: z.literal('vlan'), uid: inventoryUid }),
    z.strictObject({
      type: z.literal('access-point'),
      connectionId: z.number().int().positive(),
      key: z.string().min(1).max(INVENTORY_LIMITS.identifier),
    }),
    z.strictObject({ type: z.literal('internet') }),
  ]),
  label,
});
export type TopologyLinkInput = z.output<typeof topologyLinkInput>;

const linkParams = z.strictObject({ id: z.string().regex(/^\d{1,12}$/u) });
const base = '/api/inventory/topology';

export const networkTopologyRoutes = {
  get: defineRoute({
    method: 'GET',
    path: base,
    access: 'session',
    query: z.strictObject({ view: z.enum(TOPOLOGY_VIEWS) }),
    invalid: 'invalid-query',
    response: topologySchema,
  }),
  createLink: defineRoute({
    method: 'POST',
    path: `${base}/links`,
    access: 'session',
    body: topologyLinkInput,
    response: z.object({ id: z.number() }),
    status: 201,
  }),
  /** Closes the interval; the link stays in the history. */
  endLink: defineRoute({
    method: 'POST',
    path: `${base}/links/:id/end`,
    access: 'session',
    params: linkParams,
    ...inventoryNotFound,
    response: okResponse,
  }),
  /** Erases a link recorded by mistake, history included. */
  removeLink: defineRoute({
    method: 'DELETE',
    path: `${base}/links/:id`,
    access: 'session',
    params: linkParams,
    ...inventoryNotFound,
    response: okResponse,
  }),
};
