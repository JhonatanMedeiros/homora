/**
 * Traffic recorded from a network source's interface counters. It names no client; signed-in web
 * interface only.
 */
import { z } from 'zod';
import {
  NETWORK_READ_FAILURES,
  TRAFFIC_PERIODS,
  TRAFFIC_SKIPS,
  type TrafficPeriod,
} from '@homora/shared';
import { okResponse } from './common.js';
import { defineRoute } from './route.js';

const count = z.number().int().nonnegative();
const timestamp = z.number().int().nonnegative();

export const trafficDeviceSchema = z.object({
  /** The network device counted, for example `eth1`. */
  device: z.string(),
  /** The source's logical interfaces on it; several share its counters and are never added. */
  names: z.array(z.string()),
  /** Why the last window added nothing to this device; null when it did, or has not tried. */
  skipped: z.enum(TRAFFIC_SKIPS).nullable(),
});
export type TrafficDevice = z.output<typeof trafficDeviceSchema>;

export const trafficSourceSchema = z.object({
  connectionId: z.number(),
  name: z.string(),
  provider: z.string(),
  /** Whether this version of Homora can read counters from this kind of connection. */
  collects: z.boolean(),
  recording: z.boolean(),
  devices: z.array(trafficDeviceSchema),
  /** True when the last sample had more devices than Homora records and some were left out. */
  truncated: z.boolean().default(false),
  /** When the last attempt ran, and why it read nothing. */
  attemptedAt: timestamp.nullable(),
  failure: z.enum(NETWORK_READ_FAILURES).nullable(),
});
export type TrafficSource = z.output<typeof trafficSourceSchema>;

export const trafficPointSchema = z.object({
  at: timestamp,
  /** Null where nothing was measured: unknown, not zero. */
  rxBytes: count.nullable(),
  txBytes: count.nullable(),
  /** How much of the point's time the bytes were measured over. */
  coveredMs: count,
});
export type TrafficPoint = z.output<typeof trafficPointSchema>;

export const trafficHistorySchema = z.object({
  period: z.enum(TRAFFIC_PERIODS),
  from: timestamp,
  to: timestamp,
  stepMs: z.number().int().positive(),
  points: z.array(trafficPointSchema),
  rxBytes: count.nullable(),
  txBytes: count.nullable(),
  coveredMs: count,
});
export type TrafficHistory = z.output<typeof trafficHistorySchema>;

const historyQuery = z.strictObject({
  connectionId: z
    .union([z.number(), z.string().regex(/^\d{1,12}$/u)])
    .transform(Number)
    .pipe(z.number().int().positive()),
  /** As the source gave it; a UniFi one is a device UUID and the interface name. */
  device: z.string().min(1).max(64),
  period: z.enum(TRAFFIC_PERIODS as readonly [TrafficPeriod, ...TrafficPeriod[]]),
});
export type TrafficHistoryQuery = z.output<typeof historyQuery>;

export const networkTrafficRoutes = {
  sources: defineRoute({
    method: 'GET',
    path: '/api/network-traffic/sources',
    access: 'session',
    response: z.object({ sources: z.array(trafficSourceSchema) }),
  }),
  set: defineRoute({
    method: 'PUT',
    path: '/api/network-traffic/sources/:id',
    access: 'session',
    params: z.strictObject({ id: z.string().regex(/^\d{1,12}$/u) }),
    invalidParams: { status: 404, code: 'integration-not-found' },
    body: z.strictObject({
      recording: z.boolean(),
      /** Deletes the history recorded from the connection. */
      erase: z.boolean().default(false),
    }),
    response: okResponse,
  }),
  history: defineRoute({
    method: 'GET',
    path: '/api/network-traffic',
    access: 'session',
    query: historyQuery,
    invalid: 'invalid-query',
    response: trafficHistorySchema,
  }),
};
