/**
 * What changed on the network in a stretch of time, with where each entry comes from. Gaps are
 * entries too: what happened inside one is unknown. It names clients, so it is for the signed-in
 * web interface only.
 */
import { z } from 'zod';
import {
  DEVICE_TYPES,
  NETWORK_EVENT_CATEGORIES,
  NETWORK_EVENT_KINDS,
  NETWORK_EVENT_LIMITS,
  NETWORK_EVENT_PERIODS,
  NETWORK_READ_FAILURES,
} from '@homora/shared';
import { inventoryUid } from './inventory-common.js';
import { incidentSchema } from './monitoring-responses.js';
import { defineRoute } from './route.js';

const timestamp = z.number().int().nonnegative();
const id = z.string();
const source = z.object({ connectionId: z.number(), name: z.string() });

const change = z.object({
  type: z.literal('change'),
  id,
  /** The first reading that showed it. */
  at: timestamp,
  /** The last reading that did not: it happened between the two. */
  since: timestamp,
  /** The latest change folded into this entry. */
  lastAt: timestamp,
  changes: z.number().int().positive(),
  kind: z.enum(NETWORK_EVENT_KINDS),
  /** Connected, or up, after the latest change. */
  present: z.boolean(),
  source,
  /** Null for an access point. */
  client: z.object({ name: z.string().nullable(), deviceUid: z.string().nullable() }).nullable(),
  fromAccessPoint: z.string().nullable(),
  toAccessPoint: z.string().nullable(),
});

const gap = z.object({
  type: z.literal('gap'),
  id,
  at: timestamp,
  /** Null while it goes on. */
  until: timestamp.nullable(),
  /** `unread` has no readings at all; `incomplete` readings did not cover every client. */
  kind: z.enum(['unread', 'incomplete']),
  failure: z.enum(NETWORK_READ_FAILURES).nullable(),
  /** How many nearby stretches this entry stands for. */
  stretches: z.number().int().positive(),
  source,
});

const incident = z.object({
  type: z.literal('incident'),
  id,
  at: timestamp,
  name: z.string(),
  hasService: z.boolean(),
  isHeartbeat: z.boolean(),
  incident: incidentSchema,
});

const measurement = z.object({
  type: z.literal('measurement'),
  id,
  at: timestamp,
  until: timestamp.nullable(),
  reason: z.string(),
  failing: z.number().int().nonnegative(),
  measured: z.number().int().nonnegative(),
  /** Measured by a remote agent rather than by Homora itself. */
  remote: z.boolean(),
});

export const networkEventEntrySchema = z.discriminatedUnion('type', [
  change,
  gap,
  incident,
  measurement,
]);
export type NetworkEventEntry = z.output<typeof networkEventEntrySchema>;

export const networkEventSourceSchema = source.extend({
  consented: z.boolean(),
  /** When the readings still kept begin; null before the first one. */
  since: timestamp.nullable(),
});
export type NetworkEventSource = z.output<typeof networkEventSourceSchema>;

export const networkEventsSchema = z.object({
  from: timestamp,
  to: timestamp,
  /** By the latest moment each covers (`lastAt`, a gap's `until`), so what goes on comes first. */
  entries: z.array(networkEventEntrySchema),
  /** Older entries of the period were left out by the limit. */
  truncated: z.boolean(),
  /** Connections that can report clients, or did. */
  sources: z.array(networkEventSourceSchema),
  devices: z.array(
    z.object({
      uid: z.string(),
      name: z.string(),
      icon: z.string(),
      deviceType: z.enum(DEVICE_TYPES).nullable(),
    }),
  ),
});
export type NetworkEvents = z.output<typeof networkEventsSchema>;

const eventsQuery = z.strictObject({
  period: z.enum(NETWORK_EVENT_PERIODS).default('24h'),
  category: z.enum(NETWORK_EVENT_CATEGORIES).optional(),
  device: inventoryUid.optional(),
  limit: z
    .union([z.number(), z.string().regex(/^\d{1,3}$/u)])
    .transform(Number)
    .pipe(z.number().int().min(1).max(NETWORK_EVENT_LIMITS.maxEntries))
    .default(NETWORK_EVENT_LIMITS.pageSize),
});
export type NetworkEventsQuery = z.output<typeof eventsQuery>;

export const networkEventRoutes = {
  list: defineRoute({
    method: 'GET',
    path: '/api/inventory/network-events',
    access: 'session',
    query: eventsQuery,
    invalid: 'invalid-query',
    response: networkEventsSchema,
  }),
};
