import { z } from 'zod';
import {
  availabilityRanges,
  monitoringIncidentReasons,
  type MonitoringAvailability,
  type MonitoringConnectivity,
  type MonitoringSummary,
  type MonitoringProblems,
  type MonitoringIncidents,
  type MonitoringMaintenance,
} from '@homora/widgets';

const countsSchema = z
  .object({
    down: z.number().int().nonnegative(),
    degraded: z.number().int().nonnegative(),
    ok: z.number().int().nonnegative(),
    maintenance: z.number().int().nonnegative(),
    blocked: z.number().int().nonnegative(),
    unknown: z.number().int().nonnegative(),
  })
  .strict();
const timestamp = z.number().int().nonnegative();
const latencySchema = z
  .object({
    generatedAt: timestamp,
    range: z.enum(availabilityRanges),
    target: z
      .object({
        id: z.number().int().positive(),
        name: z.string().max(200),
        state: z.enum(['down', 'degraded', 'ok', 'maintenance', 'blocked', 'unknown']),
        stale: z.boolean(),
        lastAttempt: timestamp.nullable(),
        lastValid: z
          .object({ observedAt: timestamp, latencyMs: z.number().finite().nonnegative() })
          .strict()
          .nullable(),
        points: z
          .array(
            z
              .object({ start: timestamp, p50: z.number().finite().nonnegative().nullable() })
              .strict(),
          )
          .max(120),
      })
      .strict()
      .nullable(),
  })
  .strict();
const serviceTargetsSchema = z.array(
  z.object({ target: z.string().regex(/^[0-9a-f]{32}$/), name: z.string().max(200) }).strict(),
);
const summarySchema: z.ZodType<MonitoringSummary> = z
  .object({
    generatedAt: timestamp,
    counts: countsSchema,
    stale: z.number().int().nonnegative(),
    measurementFailure: z.boolean(),
  })
  .strict();
const problemsSchema: z.ZodType<MonitoringProblems> = z
  .object({
    generatedAt: timestamp,
    items: z
      .array(
        z
          .object({
            id: z.number().int().positive(),
            name: z.string().max(200),
            state: z.enum(['down', 'degraded']),
            lastAttempt: timestamp.nullable(),
            stale: z.boolean(),
            latencyMs: z.number().nonnegative().finite().nullable(),
            since: timestamp.nullable(),
            reason: z.string().max(40).nullable(),
            httpStatus: z.number().int().min(100).max(599).nullable(),
            isService: z.boolean(),
            isHeartbeat: z.boolean().optional(),
          })
          .strict(),
      )
      .max(50),
    truncated: z.boolean(),
    total: z.number().int().nonnegative(),
    unmeasured: z.number().int().nonnegative(),
  })
  .strict();
const incidentsSchema: z.ZodType<MonitoringIncidents> = z
  .object({
    generatedAt: timestamp,
    periodDays: z.number().int().min(1).max(30),
    items: z
      .array(
        z
          .object({
            id: z.number().int().positive(),
            monitorId: z.number().int().positive(),
            name: z.string().max(200),
            startedAt: timestamp,
            endedAt: timestamp.nullable(),
            reason: z.enum(monitoringIncidentReasons),
            httpStatus: z.number().int().min(100).max(599).nullable(),
            hasService: z.boolean(),
            isHeartbeat: z.boolean().optional(),
          })
          .strict(),
      )
      .max(50),
    truncated: z.boolean(),
  })
  .strict();
const maintenanceSchema: z.ZodType<MonitoringMaintenance> = z
  .object({
    generatedAt: timestamp,
    total: z.number().int().nonnegative(),
    items: z
      .array(
        z
          .object({
            id: z.number().int().positive(),
            monitorId: z.number().int().positive(),
            name: z.string().max(200),
            startsAt: timestamp,
            endsAt: timestamp,
            hasService: z.boolean(),
            isHeartbeat: z.boolean().optional(),
          })
          .strict(),
      )
      .max(50),
  })
  .strict();
const availabilitySchema: z.ZodType<MonitoringAvailability> = z
  .object({
    generatedAt: timestamp,
    range: z.enum(availabilityRanges),
    target: z
      .object({
        id: z.number().int().positive(),
        name: z.string().max(200),
        isService: z.boolean(),
        isHeartbeat: z.boolean().optional(),
        state: z.enum(['down', 'degraded', 'ok', 'maintenance', 'blocked', 'unknown']),
        lastAttempt: timestamp.nullable(),
        stale: z.boolean(),
        uptimePct: z.number().min(0).max(100).nullable(),
        checks: z.number().int().nonnegative(),
        upChecks: z.number().int().nonnegative(),
        downChecks: z.number().int().nonnegative(),
        unknownChecks: z.number().int().nonnegative(),
        minChecks: z.number().int().positive(),
        reconfigured: z.boolean(),
        buckets: z
          .array(
            z
              .object({
                start: z.string(),
                status: z.enum(['up', 'down', 'partial', 'unknown']),
                checks: z.number().int().nonnegative(),
              })
              .strict(),
          )
          .max(120),
      })
      .strict()
      .nullable(),
  })
  .strict();

const certificatesSchema = z
  .object({
    generatedAt: timestamp,
    items: z
      .array(
        z
          .object({
            id: z.number().int().positive(),
            name: z.string().max(200),
            expiresAt: timestamp.nullable(),
            observedAt: timestamp.nullable(),
            stale: z.boolean(),
            state: z.enum(['down', 'degraded', 'ok', 'maintenance', 'blocked', 'unknown']),
          })
          .strict(),
      )
      .max(50),
    total: z.number().int().nonnegative(),
    missingFilter: z.boolean(),
  })
  .strict();

/**
 * What each monitoring source of the local widgets answers (ADR 0052). The server parses its
 * readings through these before they leave, and the browser parses them again on arrival.
 */
const connectivitySchema: z.ZodType<MonitoringConnectivity> = z
  .object({
    generatedAt: timestamp,
    items: z
      .array(
        z
          .object({
            id: z.number().int().positive(),
            name: z.string().max(200),
            kind: z.enum(['public', 'private']),
            state: z.enum(['down', 'degraded', 'ok', 'maintenance', 'blocked', 'unknown']),
            stale: z.boolean(),
            lastAttempt: timestamp.nullable(),
            latencyMs: z.number().finite().nonnegative().nullable(),
            uptimePct: z.number().min(0).max(100).nullable(),
            measuredChecks: z.number().int().nonnegative(),
            unknownChecks: z.number().int().nonnegative(),
          })
          .strict(),
      )
      .max(20),
    total: z.number().int().nonnegative(),
  })
  .strict();
export const monitoringSourceSchemas = {
  summary: summarySchema,
  problems: problemsSchema,
  incidents: incidentsSchema,
  availability: availabilitySchema,
  latency: latencySchema,
  serviceTargets: serviceTargetsSchema,
  certificates: certificatesSchema,
  maintenance: maintenanceSchema,
  connectivity: connectivitySchema,
};
