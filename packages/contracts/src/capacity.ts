import { z } from 'zod';
import { hasControlChars } from '@homora/utils';
import { defineRoute } from './route.js';

const id = z.string().uuid();
const params = z.strictObject({ id });
export const capacityPolicySchema = z
  .strictObject({
    attention: z.number().finite().min(0).max(100),
    critical: z.number().finite().min(0).max(100),
    attentionRecovery: z.number().finite().min(0).max(100),
    criticalRecovery: z.number().finite().min(0).max(100),
    enterMs: z.number().int().min(0).max(86_400_000),
    recoverMs: z.number().int().min(0).max(86_400_000),
    intervalMs: z.number().int().min(60_000).max(3_600_000),
  })
  // One issue per broken relation, so a form can point at the field to fix.
  .superRefine((p, context) => {
    const relations = [
      ['critical', p.critical > p.attention],
      ['attentionRecovery', p.attentionRecovery < p.attention],
      ['criticalRecovery', p.criticalRecovery >= p.attention && p.criticalRecovery < p.critical],
      ['intervalMs', 3_600_000 % p.intervalMs === 0],
    ] as const;
    for (const [field, holds] of relations)
      if (!holds) context.addIssue({ code: 'custom', path: [field], message: 'Invalid limit' });
  });
export const portableCapacitySchema = z
  .strictObject({
    source: z.strictObject({
      kind: z.enum(['agent', 'integration-host']),
      name: z
        .string()
        .trim()
        .min(1)
        .max(128)
        .refine((value) => !hasControlChars(value)),
      type: z.string().min(1).max(64).optional(),
    }),
    resourceKey: z.string().min(1).max(255),
    resourceName: z
      .string()
      .trim()
      .min(1)
      .max(128)
      .refine((value) => !hasControlChars(value)),
    metric: z.enum(['cpu', 'memory', 'disk']),
    intervalMs: z
      .number()
      .int()
      .min(60_000)
      .max(3_600_000)
      .refine((value) => 3_600_000 % value === 0),
    policy: capacityPolicySchema.nullable(),
  })
  .refine(
    (item) =>
      (!item.policy || item.policy.intervalMs === item.intervalMs) &&
      (item.source.kind === 'agent'
        ? !item.source.type &&
          /^[a-z0-9][a-z0-9_-]{0,63}$/u.test(item.resourceKey) &&
          (item.metric === 'disk' || item.resourceKey === 'host')
        : Boolean(item.source.type) &&
          (/^node:[A-Za-z0-9][A-Za-z0-9-]{0,62}$/u.test(item.resourceKey) ||
            (item.metric !== 'disk' && /^guest:(qemu|lxc):[1-9][0-9]*$/u.test(item.resourceKey)))),
  );
const item = z.strictObject({
  id,
  sourceKind: z.enum(['agent', 'integration-host']),
  sourceId: z.string(),
  resourceKey: z.string(),
  resourceName: z.string(),
  metric: z.enum(['cpu', 'memory', 'disk']),
  unit: z.enum(['fraction', 'bytes']),
  intervalMs: z.number(),
  freshness: z.enum(['fresh', 'stale', 'unavailable']),
  lastAttemptAt: z.number().nullable(),
  severity: z.enum(['normal', 'attention', 'critical']).nullable(),
  last: z
    .strictObject({
      observedAt: z.number(),
      receivedAt: z.number(),
      used: z.number(),
      total: z.number(),
    })
    .nullable(),
  policy: capacityPolicySchema.nullable(),
  ruleEnabled: z.boolean(),
  maintenanceServiceId: z.number().int().positive().nullable(),
  maintenanceStatus: z.enum(['unconfigured', 'inactive', 'active', 'missing']),
});
const create = z.strictObject({
  sourceKind: z.enum(['agent', 'integration-host']),
  sourceId: z.string().min(1).max(128),
  resourceKey: z.string().min(1).max(255),
  resourceName: z
    .string()
    .trim()
    .min(1)
    .max(128)
    .refine((value) => !hasControlChars(value)),
  metric: z.enum(['cpu', 'memory', 'disk']),
  intervalMs: z
    .number()
    .int()
    .min(60_000)
    .max(3_600_000)
    .refine((value) => 3_600_000 % value === 0),
});
const history = z.strictObject({
  points: z.array(z.strictObject({ at: z.number(), used: z.number(), total: z.number() })),
  buckets: z.array(
    z.strictObject({
      at: z.number(),
      count: z.number(),
      expected: z.number(),
      min: z.number(),
      max: z.number(),
      usedSum: z.number(),
      totalSum: z.number(),
    }),
  ),
  resolution: z.enum(['raw', 'hour', 'day']),
  truncated: z.boolean(),
});
const forecast = z.discriminatedUnion('status', [
  z.strictObject({
    status: z.literal('unavailable'),
    reason: z.enum([
      'insufficient',
      'stale',
      'resized',
      'reset',
      'no-growth',
      'uncertain',
      'beyond-horizon',
    ]),
  }),
  z.strictObject({
    status: z.literal('estimated'),
    from: z.number(),
    to: z.number(),
    coverage: z.number(),
    slopePerDay: z.number(),
    lowerAt: z.number(),
    estimateAt: z.number(),
    upperAt: z.number(),
    method: z.literal('theil-sen-block-bootstrap'),
  }),
]);
export const capacity = {
  imports: defineRoute({
    method: 'GET',
    path: '/api/capacity/imports',
    access: 'session',
    response: z.strictObject({
      drafts: z.array(z.strictObject({ id, config: portableCapacitySchema })).max(500),
    }),
  }),
  bindImport: defineRoute({
    method: 'POST',
    path: '/api/capacity/imports/:id/bind',
    access: 'session',
    params,
    body: z.strictObject({ sourceId: z.string().min(1).max(128) }),
    response: z.strictObject({ id }),
    status: 201,
  }),
  discardImport: defineRoute({
    method: 'DELETE',
    path: '/api/capacity/imports/:id',
    access: 'session',
    params,
    response: null,
  }),
  list: defineRoute({
    method: 'GET',
    path: '/api/capacity/series',
    access: 'session',
    response: z.strictObject({ series: z.array(item).max(500) }),
  }),
  create: defineRoute({
    method: 'POST',
    path: '/api/capacity/series',
    access: 'session',
    body: create,
    response: z.strictObject({ id }),
    status: 201,
  }),
  configure: defineRoute({
    method: 'PUT',
    path: '/api/capacity/series/:id/rule',
    access: 'session',
    params,
    body: capacityPolicySchema,
    response: z.strictObject({ revision: z.number().int().positive() }),
  }),
  bindMaintenance: defineRoute({
    method: 'PUT',
    path: '/api/capacity/series/:id/maintenance',
    access: 'session',
    params,
    body: z.strictObject({ serviceId: z.number().int().positive().nullable() }),
    response: null,
  }),
  maintenanceEvents: defineRoute({
    method: 'GET',
    path: '/api/capacity/series/:id/maintenance-events',
    access: 'session',
    params,
    response: z.strictObject({
      events: z
        .array(
          z.strictObject({
            id: z.string(),
            observedAt: z.number(),
            previousSeverity: z.enum(['normal', 'attention', 'critical']),
            severity: z.enum(['normal', 'attention', 'critical']),
            value: z.number(),
          }),
        )
        .max(100),
    }),
  }),
  retire: defineRoute({
    method: 'DELETE',
    path: '/api/capacity/series/:id',
    access: 'session',
    params,
    response: null,
  }),
  disableRule: defineRoute({
    method: 'DELETE',
    path: '/api/capacity/series/:id/rule',
    access: 'session',
    params,
    response: null,
  }),
  history: defineRoute({
    method: 'GET',
    path: '/api/capacity/series/:id/history',
    access: 'session',
    params,
    query: z
      .strictObject({
        from: z.coerce.number().int().nonnegative(),
        to: z.coerce.number().int().nonnegative(),
        resolution: z.enum(['raw', 'hour', 'day']).default('raw'),
      })
      .refine(
        (q) =>
          q.to >= q.from &&
          q.to - q.from <= { raw: 7, hour: 90, day: 730 }[q.resolution] * 86_400_000,
      ),
    response: history,
  }),
  forecast: defineRoute({
    method: 'GET',
    path: '/api/capacity/series/:id/forecast',
    access: 'session',
    params,
    response: forecast,
  }),
};
