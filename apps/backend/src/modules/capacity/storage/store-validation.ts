import { z } from 'zod';
import { validCapacityPolicy, type CapacityState } from '../thresholds.js';

export const policySchema = z
  .object({
    attention: z.number().finite(),
    critical: z.number().finite(),
    attentionRecovery: z.number().finite(),
    criticalRecovery: z.number().finite(),
    enterMs: z.number().finite(),
    recoverMs: z.number().finite(),
    intervalMs: z.number().finite(),
  })
  .strict()
  .refine(validCapacityPolicy);
const severity = z.enum(['normal', 'attention', 'critical']);
export const stateSchema = z
  .object({
    severity,
    lastAt: z.number().finite().nullable(),
    pending: z.object({ severity, since: z.number().finite() }).strict().nullable(),
  })
  .strict();
export const seriesSchema = z
  .object({
    id: z.string().min(1).max(128),
    sourceKind: z.string().min(1).max(32),
    sourceId: z.string().min(1).max(128),
    resourceKey: z.string().min(1).max(255),
    resourceName: z.string().min(1).max(255),
    metric: z.enum(['cpu', 'memory', 'disk', 'swap', 'inodes']),
    unit: z.enum(['bytes', 'fraction', 'count']),
    generation: z.number().int().min(1),
    intervalMs: z.number().int().min(60_000).max(3_600_000),
    createdAt: z.number().int().nonnegative(),
  })
  .strict();
export const initial: CapacityState = { severity: 'normal', lastAt: null, pending: null };
