import { z } from 'zod';
import type { NotificationEvent } from '../notification-transitions.js';

const service = z
  .object({ id: z.number().int().nonnegative(), name: z.string(), category: z.string().optional() })
  .strict();
const base = {
  service,
  at: z.string(),
  httpStatus: z.number().nullable(),
  latencyMs: z.number().nullable(),
  outageDurationMs: z.number().nonnegative().optional(),
  openingUncertain: z.boolean().optional(),
  followUp: z
    .object({
      kind: z.enum(['reminder', 'escalation']),
      step: z.number().int().nonnegative(),
      occurrence: z.number().int().nonnegative(),
      incidentId: z.number().int().positive(),
    })
    .strict()
    .optional(),
};
const reason = z.enum([
  'responding',
  'redirect',
  'login-required',
  'unexpected-status',
  'not-found',
  'error-status',
  'reachable',
  'destination-blocked',
  'no-response',
  'content-mismatch',
  'cert-expired',
  'cert-invalid',
  'cert-expiring',
  'maintenance',
  'unchecked',
  'agent-silent',
  'agent-reporting',
  'measurement-unavailable',
  'measurement-restored',
  'heartbeat-missed',
  'heartbeat-runtime',
  'heartbeat-failed',
]);
export const notificationEventSchema: z.ZodType<NotificationEvent> = z.union([
  z
    .object({
      ...base,
      event: z.enum(['down', 'up']),
      status: z.enum(['available', 'unavailable']),
      reason,
      agent: z
        .object({
          monitors: z.number().int().nonnegative(),
          incidentId: z.number().int().positive().optional(),
        })
        .strict()
        .optional(),
      measurement: z
        .object({
          incidentId: z.number().int().positive(),
          monitors: z.number().int().nonnegative(),
        })
        .strict()
        .optional(),
      producer: z
        .object({
          name: z.string().regex(/^[a-z][a-z0-9-]{0,31}$/u),
          sourceId: z.string().min(1).max(200),
          incidentKey: z.string().min(1).max(200),
          sequence: z.number().int().safe().nonnegative(),
          severity: z.enum(['info', 'warning', 'critical']),
        })
        .strict()
        .optional(),
    })
    .strict(),
  z
    .object({
      ...base,
      event: z.enum(['reported', 'reported-resolved']),
      status: z.null(),
      reason: z.literal('manual'),
      httpStatus: z.null(),
      latencyMs: z.null(),
      phase: z.enum(['investigating', 'identified', 'monitoring', 'resolved']),
      message: z.string().max(1000),
      incidentId: z.number().int().positive().optional(),
    })
    .strict(),
]);
