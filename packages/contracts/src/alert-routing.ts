import { z } from 'zod';

import { defineRoute } from './route.js';
import { idParams, okResponse } from './common.js';
import { alertScheduleSchema } from './alert-schedule.js';

const positiveIds = z.array(z.number().int().positive()).min(1).max(100);
const eventTypes = z.array(z.string().min(1).max(80)).min(1).max(100);
const severities = z
  .array(z.enum(['info', 'warning', 'critical']))
  .min(1)
  .max(3);

/** Selectors are ANDed; values within one selector are alternatives. */
export const alertSelectorSchema = z
  .object({
    monitorIds: positiveIds.optional(),
    groupIds: positiveIds.optional(),
    eventTypes: eventTypes.optional(),
    severities: severities.optional(),
  })
  .strict();

export const alertRoutingRuleSchema = z
  .object({
    id: z.number().int().positive(),
    priority: z.number().int().nonnegative(),
    enabled: z.boolean(),
    selector: alertSelectorSchema,
    schedule: alertScheduleSchema.optional(),
    grouping: z
      .object({
        by: z.enum(['monitor', 'group']),
        windowMs: z
          .number()
          .int()
          .min(1000)
          .max(15 * 60_000),
      })
      .strict()
      .optional(),
    followUps: z
      .array(
        z
          .object({
            kind: z.enum(['reminder', 'escalation']),
            delayMs: z
              .number()
              .int()
              .min(60_000)
              .max(30 * 24 * 60 * 60_000),
            channelIds: positiveIds,
            repeatEveryMs: z
              .number()
              .int()
              .min(60_000)
              .max(30 * 24 * 60 * 60_000)
              .optional(),
            repeats: z.number().int().min(0).max(10).default(0),
          })
          .strict()
          .refine((step) => step.repeats === 0 || step.repeatEveryMs !== undefined),
      )
      .max(10)
      .optional(),
    action: z.discriminatedUnion('kind', [
      z.object({ kind: z.literal('deliver'), channelIds: positiveIds }).strict(),
      z.object({ kind: z.literal('discard') }).strict(),
    ]),
  })
  .strict();

export type AlertRoutingRule = z.infer<typeof alertRoutingRuleSchema>;
export const alertRoutingInputSchema = alertRoutingRuleSchema.omit({ id: true });
export const alertRoutingSimulationSchema = z
  .object({
    monitorId: z.number().int().positive().nullable(),
    groupId: z.number().int().positive().nullable(),
    eventType: z.string().trim().min(1).max(80),
    severity: z.enum(['info', 'warning', 'critical']),
  })
  .strict();

const comparedDecision = z.object({
  ruleId: z.number().int().positive().nullable(),
  channelIds: z.array(z.number().int().positive()),
  discarded: z.boolean(),
});
/** What a draft of the rules would change over the recent local events; nothing is sent or saved. */
export const alertRuleComparisonSchema = z
  .object({
    sample: z.object({
      size: z.number().int().nonnegative(),
      from: z.number().nullable(),
      to: z.number().nullable(),
      sufficient: z.boolean(),
      minimum: z.number().int().positive(),
    }),
    changed: z.number().int().nonnegative(),
    movedChannel: z.number().int().nonnegative(),
    newlySuppressed: z.number().int().nonnegative(),
    noLongerSuppressed: z.number().int().nonnegative(),
    groupingChanged: z.number().int().nonnegative(),
    silenced: z.number().int().nonnegative(),
    channels: z.array(
      z.object({
        id: z.number().int().positive(),
        label: z.string(),
        gained: z.number().int().nonnegative(),
        lost: z.number().int().nonnegative(),
      }),
    ),
    examples: z.array(
      z.object({
        eventType: z.string(),
        severity: z.enum(['info', 'warning', 'critical']),
        monitorId: z.number().int().positive().nullable(),
        before: comparedDecision,
        after: comparedDecision,
      }),
    ),
  })
  .strict();
export type AlertRuleComparison = z.output<typeof alertRuleComparisonSchema>;

export const alertRouting = {
  compare: defineRoute({
    method: 'POST',
    path: '/api/alerts/rules/compare',
    access: 'session',
    body: z.object({ rules: z.array(alertRoutingRuleSchema).max(50) }).strict(),
    response: alertRuleComparisonSchema,
  }),
  simulate: defineRoute({
    method: 'POST',
    path: '/api/alerts/rules/simulate',
    access: 'session',
    body: alertRoutingSimulationSchema,
    response: z
      .object({
        ruleId: z.number().int().positive().nullable(),
        channelIds: z.array(z.number().int().positive()),
        discarded: z.boolean(),
      })
      .strict(),
  }),
  list: defineRoute({
    method: 'GET',
    path: '/api/alerts/rules',
    access: 'session',
    response: z.array(alertRoutingRuleSchema),
  }),
  create: defineRoute({
    method: 'POST',
    path: '/api/alerts/rules',
    access: 'session',
    body: alertRoutingInputSchema,
    response: alertRoutingRuleSchema,
    status: 201,
  }),
  update: defineRoute({
    method: 'PUT',
    path: '/api/alerts/rules/:id',
    access: 'session',
    params: idParams,
    invalidParams: { status: 404, code: 'not-found' },
    body: z.object({ value: alertRoutingInputSchema, expected: alertRoutingRuleSchema }).strict(),
    response: alertRoutingRuleSchema,
    errors: ['alert-rule-conflict'],
  }),
  remove: defineRoute({
    method: 'DELETE',
    path: '/api/alerts/rules/:id',
    access: 'session',
    params: idParams,
    invalidParams: { status: 404, code: 'not-found' },
    body: z.object({ expected: alertRoutingRuleSchema }).strict(),
    response: okResponse,
    errors: ['alert-rule-conflict'],
  }),
};
