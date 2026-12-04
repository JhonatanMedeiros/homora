import {
  DEGRADED_LATENCY_MAX,
  DEGRADED_LATENCY_MIN,
  INCIDENT_PHASES,
  MAINTENANCE_NOTE_MAX,
  THRESHOLD_MAX,
} from '@homora/shared';
import { z } from 'zod';
import { incidentMessageSchema } from './incident-updates.js';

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
