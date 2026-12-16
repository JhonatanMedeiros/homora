import {
  DEGRADED_LATENCY_MAX,
  INCIDENT_MESSAGE_MAX,
  DEGRADED_LATENCY_MIN,
  INCIDENT_PHASES,
  MAINTENANCE_NOTE_MAX,
  THRESHOLD_MAX,
} from '@homora/shared';
import { z } from 'zod';

/**
 * Plain text written by a person: line breaks and tabs are the only control characters kept, and
 * nothing renders it as markup.
 */
export const incidentMessageSchema = z
  .string()
  .transform((value) => value.replaceAll(/\r\n?/gu, '\n').trim())
  .pipe(
    z
      .string()
      .min(1)
      .max(INCIDENT_MESSAGE_MAX)
      // oxlint-disable-next-line no-control-regex -- refusing control characters is the point
      .refine((value) => !/[\u0000-\u0008\u000B-\u001F\u007F]/u.test(value)),
  );

export const publicStatusSettingsSchema = z
  .object({
    enabled: z.boolean().optional(),
    title: z.string().trim().max(60).optional(),
    description: z.string().trim().max(160).optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.enabled !== undefined || value.title !== undefined || value.description !== undefined,
  );
export const servicePublicSchema = z.object({ isPublic: z.boolean() }).strict();

/** Alert thresholds and the "degraded" latency of one service; every field is required. */
export const monitorSettingsSchema = z
  .object({
    failureThreshold: z.number().int().min(1).max(THRESHOLD_MAX),
    recoveryThreshold: z.number().int().min(1).max(THRESHOLD_MAX),
    degradedLatencyMs: z
      .number()
      .int()
      .min(DEGRADED_LATENCY_MIN)
      .max(DEGRADED_LATENCY_MAX)
      .nullable(),
  })
  .strict();
export const latencyQuerySchema = z
  .object({ range: z.enum(['24h', '7d', '30d']).optional() })
  .strict();
export const maintenanceSchema = z
  .object({
    startsAt: z.number().int().positive(),
    endsAt: z.number().int().positive(),
    note: z.string().trim().max(MAINTENANCE_NOTE_MAX).default(''),
  })
  .strict();
const updatePhase = z.enum(INCIDENT_PHASES);
export const incidentReportSchema = z
  .object({
    phase: updatePhase.exclude(['resolved']),
    message: incidentMessageSchema,
    isPublic: z.boolean(),
  })
  .strict();
export const incidentUpdateSchema = z
  .object({ phase: updatePhase, message: incidentMessageSchema, isPublic: z.boolean() })
  .strict();
export const incidentUpdateEditSchema = z
  .object({ message: incidentMessageSchema.optional(), isPublic: z.boolean().optional() })
  .strict()
  .refine((value) => value.message !== undefined || value.isPublic !== undefined);
export const incidentQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).optional(),
    before: z.coerce.number().int().positive().optional(),
  })
  .strict();

export const monitoringTrustSchema = z.object({ bundle: z.string().max(65_536) }).strict();

/** A probe as the form sends it; the store applies the rules of each field. */
export const probeBodySchema = z
  .object({
    name: z.string().max(200),
    address: z.string().max(2100),
    checkType: z.string().max(20).optional(),
    checkInterval: z.number().int().safe().nullable().optional(),
    expectedStatus: z
      .union([z.string().max(10), z.number().int()])
      .nullable()
      .optional(),
    checkMatch: z.string().max(400).nullable().optional(),
    allowPrivate: z.boolean().optional(),
    // Omitted on edit keeps the current flag. Agents never send this: it is not on probe proposals.
    connectivityReference: z.boolean().optional(),
  })
  .strict();
