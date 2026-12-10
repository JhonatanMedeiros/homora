import { z } from 'zod';
import { alertRoutingInputSchema, alertSelectorSchema } from './alert-routing.js';
import { defineRoute } from './route.js';
import { shaped } from './common.js';

const referenceName = z
  .string()
  .min(1)
  .max(200)
  .refine((value) => value.trim().length > 0);
const names = z.array(referenceName).min(1).max(100);
const selector = alertSelectorSchema
  .omit({ monitorIds: true, groupIds: true })
  .extend({
    monitors: names.optional(),
    groups: names.optional(),
  })
  .strict();
const { channelIds: _channelIds, ...stepFields } =
  alertRoutingInputSchema.shape.followUps.unwrap().element.shape;
const step = z
  .object({ ...stepFields, channels: names })
  .strict()
  .refine((value) => value.repeats === 0 || value.repeatEveryMs !== undefined);

/** Names are references only. Destinations, credentials and internal identifiers never travel. */
export const portableAlertRuleSchema = alertRoutingInputSchema
  .omit({ selector: true, action: true, followUps: true })
  .extend({
    selector,
    action: z.discriminatedUnion('kind', [
      z.object({ kind: z.literal('discard') }).strict(),
      z.object({ kind: z.literal('deliver'), channels: names }).strict(),
    ]),
    followUps: z.array(step).max(10).optional(),
  })
  .strict();

export const portableAlertsSchema = z
  .object({
    version: z.literal(1),
    rules: z.array(portableAlertRuleSchema).max(1000),
  })
  .strict();
export type PortableAlerts = z.infer<typeof portableAlertsSchema>;

const mapping = z
  .array(z.object({ name: referenceName, id: z.number().int().positive() }).strict())
  .max(1000)
  .refine(
    (entries) =>
      new Set(entries.map(({ name }) => name)).size === entries.length &&
      new Set(entries.map(({ id }) => id)).size === entries.length,
  );
export const alertTransferMappingSchema = z
  .object({
    monitors: mapping,
    groups: mapping,
    channels: mapping,
  })
  .strict();
export type AlertTransferMapping = z.infer<typeof alertTransferMappingSchema>;

const transferInput = z
  .object({ document: portableAlertsSchema, mapping: alertTransferMappingSchema })
  .strict();
export type AlertTransferPreview = {
  token: string;
  rules: {
    index: number;
    status: 'ready' | 'missing-reference' | 'priority-conflict';
    rule?: z.infer<typeof alertRoutingInputSchema>;
  }[];
  choices: {
    monitors: { id: number; name: string }[];
    groups: { id: number; name: string }[];
    channels: { id: number; name: string }[];
  };
};
export const alertTransfer = {
  export: defineRoute({
    method: 'GET',
    path: '/api/alerts/transfer',
    access: 'session',
    response: portableAlertsSchema,
  }),
  preview: defineRoute({
    method: 'POST',
    path: '/api/alerts/transfer/preview',
    access: 'session',
    body: transferInput,
    response: shaped<AlertTransferPreview>()(
      z.object({
        token: z.string(),
        rules: z.array(
          z.object({
            index: z.number(),
            status: z.enum(['ready', 'missing-reference', 'priority-conflict']),
            rule: alertRoutingInputSchema.optional(),
          }),
        ),
        choices: z.object({
          monitors: z.array(z.object({ id: z.number(), name: z.string() })),
          groups: z.array(z.object({ id: z.number(), name: z.string() })),
          channels: z.array(z.object({ id: z.number(), name: z.string() })),
        }),
      }),
    ),
  }),
  apply: defineRoute({
    method: 'POST',
    path: '/api/alerts/transfer/apply',
    access: 'session',
    body: transferInput.extend({ expectedToken: z.string().regex(/^[a-f0-9]{64}$/u) }).strict(),
    response: z.object({ created: z.number().int().nonnegative() }).strict(),
    errors: ['config-changed'],
  }),
};
