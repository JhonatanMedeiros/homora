import { z } from 'zod';
import { LEGACY_WIDGET_SOURCES, integrationDefinitions } from '@homora/integrations';
import { OPEN_TARGETS } from '@homora/shared';

/** Types and stored fields come from the definitions, so no schema lists them by hand. */
export const integrationTypes = integrationDefinitions.map(({ type }) => type) as [
  string,
  ...string[],
];
export const integrationTypeSchema = z.enum(integrationTypes);

/** Public (non-secret) keys across all integrations, stored in `public_config`. */
export const publicFieldKeys = [
  ...new Set(
    integrationDefinitions.flatMap(({ fields }) =>
      fields.filter(({ kind }) => kind === 'text').map(({ key }) => key),
    ),
  ),
];
export const publicFieldShape = (max: number, trim = false) =>
  Object.fromEntries(
    publicFieldKeys.map((key) => [
      key,
      (trim ? z.string().trim() : z.string()).max(max).optional(),
    ]),
  ) as Record<string, z.ZodOptional<z.ZodString>>;

/**
 * Optional boolean keys. Missing means off, so a stored config or proposal from before the field
 * existed still parses. A string is rejected: the value is JSON `true` or `false`, never text.
 */
export const booleanConfigShape = (keys: readonly string[]) =>
  Object.fromEntries(keys.map((key) => [key, z.boolean().optional()])) as Record<
    string,
    z.ZodOptional<z.ZodBoolean>
  >;

/** Boolean keys declared by built-in definitions. Empty until a definition uses the kind. */
export const publicBooleanKeys = [
  ...new Set(
    integrationDefinitions.flatMap(({ fields }) =>
      fields.filter(({ kind }) => kind === 'boolean').map(({ key }) => key),
    ),
  ),
];
export const publicBooleanShape = () => booleanConfigShape(publicBooleanKeys);

const boundedText = (max: number) => z.string().max(max);

const connectionFields = z
  .object({
    type: integrationTypeSchema.optional(),
    name: z.string().trim().min(1).max(80).optional(),
    url: z.string().trim().min(1).max(2048).optional(),
    allowPrivate: z.boolean().optional(),
    openTarget: z.enum(OPEN_TARGETS).optional(),
    ...publicFieldShape(255),
    ...publicBooleanShape(),
    tokenId: boundedText(255).optional(),
    secret: boundedText(65536).optional(),
    ca: boundedText(65536).optional(),
    removeCa: z.boolean().optional(),
  })
  .strict();

/** A new connection; the integration's definition then checks the fields it requires. */
export const createConnectionSchema = connectionFields.extend({
  type: integrationTypeSchema,
  name: z.string().trim().min(1).max(80),
  url: z.string().trim().min(1).max(2048),
});

/** The fields to change; a secret or CA left out keeps the stored one. */
export const updateConnectionSchema = connectionFields;

/** Ids the widget's definition declares; others are ignored, so versions can differ. */
const hiddenFields = z.array(z.string().regex(/^[a-z][a-zA-Z0-9-]{0,39}$/)).max(64);

/** A widget reads one connection, or a legacy source of the instance itself. */
export const createWidgetSchema = z
  .object({
    integrationId: z.number().int().safe().positive().optional(),
    source: z.enum(LEGACY_WIDGET_SOURCES).optional(),
    name: z.string().trim().min(1).max(80),
    serviceId: z.number().int().safe().positive().nullable().optional(),
    hiddenFields: hiddenFields.optional(),
  })
  .strict()
  .refine((value) => (value.integrationId === undefined) !== (value.source === undefined));

export const updateWidgetSchema = z
  .object({
    serviceId: z.number().int().safe().positive().nullable().optional(),
    name: z.string().trim().min(1).max(80).optional(),
    hiddenFields: hiddenFields.optional(),
  })
  .strict()
  .refine((value) => Object.values(value).some((entry) => entry !== undefined));
