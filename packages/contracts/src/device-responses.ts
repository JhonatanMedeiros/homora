import { z } from 'zod';
import {
  DEVICE_FEATURES,
  DEVICE_HOST_STATES,
  DEVICE_NETWORK_KINDS,
  DEVICE_NETWORK_STATES,
  DEVICE_RANGES,
  DEVICE_SLOT_STATES,
  DEVICE_SOURCE_CONDITIONS,
  DEVICE_WORKLOAD_STATES,
  type DeviceHosts,
  type DeviceIncidents,
  type DeviceServiceDetail,
  type DeviceStatus,
} from '@homora/device-contract';
import type { Device, IssuedDevice } from '@homora/shared';
import { shaped } from './common.js';

const deviceFields = {
  id: z.string(),
  name: z.string(),
  createdAt: z.number(),
  lastUsedAt: z.number().nullable(),
};
export const deviceSchema = shaped<Device>()(z.object(deviceFields));
export const issuedDeviceSchema = shaped<IssuedDevice>()(
  z.object({ ...deviceFields, token: z.string() }),
);

export const deviceStatusSchema = shaped<DeviceStatus>()(
  z.object({
    version: z.literal(1),
    generatedAt: z.string(),
    features: z.array(z.enum(DEVICE_FEATURES)),
    summary: z.object({
      total: z.number(),
      online: z.number(),
      offline: z.number(),
      unknown: z.number(),
      degraded: z.number(),
    }),
    groups: z.array(z.object({ id: z.number(), name: z.string() })),
    capacity: z
      .object({
        items: z.array(
          z.object({
            id: z.string(),
            name: z.string(),
            metric: z.enum(['cpu', 'memory', 'disk']),
            freshness: z.enum(['fresh', 'stale', 'unavailable']),
            severity: z.enum(['normal', 'attention', 'critical']).nullable(),
            maintenance: z.enum(['active', 'missing']).optional(),
            percent: z.number().nullable(),
            observedAt: z.string().nullable(),
          }),
        ),
        truncated: z.boolean(),
      })
      .optional(),
    network: z
      .object({
        links: z.array(
          z.object({
            kind: z.enum(DEVICE_NETWORK_KINDS),
            state: z.enum(DEVICE_NETWORK_STATES),
            total: z.number(),
            answering: z.number(),
            checkedAt: z.string().nullable(),
            downSince: z.string().nullable(),
            stale: z.boolean(),
          }),
        ),
      })
      .optional(),
    heartbeats: z
      .array(
        z.object({
          id: z.number(),
          serviceId: z.number().nullable().optional(),
          name: z.string(),
          status: z.enum(['available', 'unavailable', 'unknown']),
          maintenance: z.boolean(),
          lastCheckedAt: z.string().nullable(),
          manuallyResolved: z.boolean(),
        }),
      )
      .optional(),
    heartbeatsTruncated: z.boolean().optional(),
    servicesTruncated: z.boolean().optional(),
    services: z.array(
      z.object({
        id: z.number(),
        name: z.string(),
        status: z.enum(['available', 'unavailable', 'unknown']),
        maintenance: z.boolean(),
        lastCheckedAt: z.string().nullable(),
        downSince: z.string().nullable(),
        latencyMs: z.number().nullable(),
        degraded: z.boolean(),
        groupId: z.number().nullable(),
        position: z.number(),
        pinned: z.boolean(),
        pinnedPosition: z.number().nullable(),
        icon: z.string(),
        url: z.string().nullable(),
        links: z.array(
          z.object({ name: z.string(), type: z.string().nullable(), url: z.string() }),
        ),
      }),
    ),
  }),
);

const usage = z.object({ used: z.number(), total: z.number() }).nullable();
export const deviceHostsSchema = shaped<DeviceHosts>()(
  z.object({
    version: z.literal(1),
    generatedAt: z.string(),
    hosts: z.array(
      z.object({
        name: z.string(),
        source: z.string(),
        status: z.enum(DEVICE_HOST_STATES),
        cpu: z.number().nullable(),
        memory: usage,
        disk: usage,
      }),
    ),
    attention: z.array(
      z.object({ name: z.string(), source: z.string(), state: z.enum(DEVICE_WORKLOAD_STATES) }),
    ),
    truncated: z.boolean(),
    problems: z.array(
      z.object({
        name: z.string(),
        kind: z.enum(['hosts', 'docker']),
        condition: z.enum(DEVICE_SOURCE_CONDITIONS),
      }),
    ),
  }),
);

const incidentFields = { id: z.number(), startedAt: z.string(), endedAt: z.string().nullable() };
export const deviceIncidentsSchema = shaped<DeviceIncidents>()(
  z.object({
    version: z.literal(1),
    generatedAt: z.string(),
    days: z.number(),
    truncated: z.boolean(),
    incidents: z.array(
      z.object({
        ...incidentFields,
        serviceId: z.number(),
        serviceName: z.string(),
        acknowledged: z.boolean().optional(),
      }),
    ),
    alertSummary: z.object({ open: z.number(), acknowledged: z.number() }).optional(),
    maintenance: z.array(
      z.object({
        id: z.number(),
        serviceId: z.number(),
        serviceName: z.string(),
        startsAt: z.string(),
        endsAt: z.string(),
      }),
    ),
  }),
);

export const deviceServiceDetailSchema = shaped<DeviceServiceDetail>()(
  z.object({
    version: z.literal(1),
    generatedAt: z.string(),
    serviceId: z.number(),
    range: z.enum(DEVICE_RANGES),
    uptimePct: z.number().nullable(),
    checks: z.number(),
    latency: z.object({ p50Ms: z.number().nullable(), p95Ms: z.number().nullable() }),
    start: z.string(),
    slotMs: z.number(),
    slots: z.array(
      z.object({ status: z.enum(DEVICE_SLOT_STATES), latencyMs: z.number().nullable() }),
    ),
    incidents: z.array(z.object(incidentFields)),
  }),
);
