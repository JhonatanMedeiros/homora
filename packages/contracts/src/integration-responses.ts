import { z } from 'zod';
import { shaped } from './common.js';
import type { Connection, IntegrationWidget } from './integrations.js';

const lastTest = z.object({ at: z.number(), result: z.string() });
/**
 * A connection as the browser sees it. Besides the named fields it carries the public fields its
 * integration declares (entityId, username, slug, ...); the store only copies those, never a secret.
 */
export const connectionSchema = shaped<Connection>()(
  z
    .object({
      id: z.number(),
      type: z.string(),
      name: z.string(),
      url: z.string(),
      allowPrivate: z.boolean(),
      hasSecret: z.boolean(),
      hasCa: z.boolean(),
      lastTest: lastTest.nullable().optional(),
    })
    .catchall(z.union([z.string(), z.number(), z.boolean(), lastTest, z.null()]).optional()),
);

export const integrationWidgetSchema = shaped<IntegrationWidget>()(
  z.object({
    id: z.number(),
    integrationId: z.number(),
    type: z.string(),
    name: z.string(),
    serviceId: z.number().nullable(),
    hiddenFields: z.array(z.string()),
  }),
);

const text = { text: z.string(), key: z.string().optional() };
const manifestField = z.object({
  key: z.string(),
  kind: z.enum(['url', 'text', 'secret', 'token-id', 'boolean']),
  label: z.string(),
  labelKey: z.string().optional(),
  placeholder: z.string().optional(),
  placeholderKey: z.string().optional(),
  help: z.string().optional(),
  warning: z.string().optional(),
  warningKey: z.string().optional(),
  required: z.boolean(),
  maxLength: z.number().optional(),
  pattern: z.string().optional(),
  defaultValue: z.string().optional(),
  httpsOnly: z.boolean().optional(),
  allowPath: z.boolean().optional(),
  picker: z.literal('host-node').optional(),
  identity: z.boolean().optional(),
  errorCode: z.string().optional(),
});
const manifestDisplay = z.object({
  values: z
    .record(
      z.string(),
      z.object({ from: z.string(), map: z.record(z.string(), z.object(text)).optional() }),
    )
    .optional(),
  summary: z.object(text),
  stats: z.array(
    z.object({
      field: z.string(),
      label: z.string(),
      labelKey: z.string().optional(),
      value: z.string(),
      hideWhenZero: z.string().optional(),
    }),
  ),
});
/**
 * An installed integration type with the public part of its definition: the form fields and how
 * its data is shown. Requests, credentials handling and extraction rules stay on the server.
 */
export const catalogEntrySchema = z.object({
  type: z.string(),
  label: z.string(),
  capabilities: z.array(z.string()),
  kind: z.enum(['manifest', 'code']).optional(),
  mark: z.string().optional(),
  brandIcon: z.string().optional(),
  fields: z.array(manifestField).optional(),
  display: z.union([manifestDisplay, z.literal('custom')]).optional(),
});

/**
 * What a connection read, with when. `data` is the integration's own shape (its manifest's
 * extraction, or a host or resource inventory): the integration that declared it parses it.
 */
export const connectionReadingSchema = z.object({
  data: z.unknown(),
  checkedAt: z.string().optional(),
});
