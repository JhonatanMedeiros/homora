import { LEGACY_WIDGET_SOURCES } from '@homora/integrations';
import { OPEN_TARGETS } from '@homora/shared';
import { z } from 'zod';
import {
  integrationTypeSchema as integrationType,
  publicFieldShape,
} from './integration-fields.js';

const boundedText = (max: number) => z.string().max(max);

const connectionFields = z
  .object({
    type: integrationType.optional(),
    name: z.string().trim().min(1).max(80).optional(),
    url: z.string().trim().min(1).max(2048).optional(),
    allowPrivate: z.boolean().optional(),
    openTarget: z.enum(OPEN_TARGETS).optional(),
    ...publicFieldShape(255),
    tokenId: boundedText(255).optional(),
    secret: boundedText(65536).optional(),
    ca: boundedText(65536).optional(),
    removeCa: z.boolean().optional(),
  })
  .strict();

export const createConnectionSchema = connectionFields.extend({
  type: integrationType,
  name: z.string().trim().min(1).max(80),
  url: z.string().trim().min(1).max(2048),
});

export const updateConnectionSchema = connectionFields;

export const createWidgetSchema = z
  .object({
    integrationId: z.number().int().safe().positive().optional(),
    source: z.enum(LEGACY_WIDGET_SOURCES).optional(),
    name: z.string().trim().min(1).max(80),
    serviceId: z.number().int().safe().positive().nullable().optional(),
  })
  .strict()
  .refine((value) => (value.integrationId === undefined) !== (value.source === undefined));

export const updateWidgetSchema = z
  .object({
    serviceId: z.number().int().safe().positive().nullable().optional(),
    name: z.string().trim().min(1).max(80).optional(),
  })
  .strict()
  .refine((value) => value.serviceId !== undefined || value.name !== undefined);

export const refreshQuerySchema = z
  .object({ refresh: z.enum(['true', 'false']).optional() })
  .strict();
