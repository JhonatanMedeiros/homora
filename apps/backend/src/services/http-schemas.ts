import {
  OPEN_TARGETS,
  CHECK_INTERVAL_MAX,
  CHECK_TYPES,
  CHECK_INTERVAL_MIN,
  ICON_MAX_LENGTH,
  LINK_NAME_MAX,
  LINK_TYPE_NAME_MAX,
  LINK_URL_MAX,
  LINK_COLORS,
  SERVICE_LINKS_MAX,
  isCheckMatch,
  isCheckPath,
  isCheckUrl,
  isExpectedStatus,
  isNodeName,
  isVmid,
} from '@homora/shared';
import { z } from 'zod';
import { MAX_GROUP_COLUMNS } from '../group-limits.js';

export const serviceInputSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    url: z.string().trim().min(1).max(2048),
    category: z.string().trim().min(1).max(40),
    description: z.string().trim().max(140).optional(),
    icon: z.string().trim().max(ICON_MAX_LENGTH).optional(),
    position: z.number().int().safe().min(0).optional(),
    allowPrivate: z.boolean().optional(),
    checkInsecure: z.boolean().optional(),
    openTarget: z.enum(OPEN_TARGETS).optional(),
    checkType: z.enum(CHECK_TYPES).optional(),
    expectedStatus: z
      .union([z.string().refine(isExpectedStatus), z.number().int().min(100).max(599)])
      .nullable()
      .optional(),
    checkPath: z.string().refine(isCheckPath).nullable().optional(),
    checkUrl: z
      .string()
      .refine((value) => isCheckUrl(value))
      .nullable()
      .optional(),
    checkMatch: z.string().refine(isCheckMatch).nullable().optional(),
    checkInterval: z
      .number()
      .int()
      .min(CHECK_INTERVAL_MIN)
      .max(CHECK_INTERVAL_MAX)
      .nullable()
      .optional(),
  })
  .strict();

export const hostLinkSchema = z
  .object({
    connectionId: z.number().int().safe().positive(),
    node: z.string().refine(isNodeName),
    vmid: z.number().int().safe().refine(isVmid),
    type: z.enum(['qemu', 'lxc']),
  })
  .strict();
/** Web UI only: agent proposals keep using `serviceInputSchema`, which rejects `host`. */
export const serviceLinkSchema = z
  .object({
    url: z.string().trim().min(1).max(LINK_URL_MAX),
    name: z
      .string()
      .max(LINK_NAME_MAX * 2)
      .optional(),
    typeId: z.number().int().safe().positive().nullable().optional(),
    openTarget: z.enum(OPEN_TARGETS).nullable().optional(),
  })
  .strict();
export const linkTypeCreateSchema = z
  .object({ name: z.string().max(LINK_TYPE_NAME_MAX * 4), color: z.enum(LINK_COLORS) })
  .strict();
export const linkTypeUpdateSchema = z
  .object({
    name: z
      .string()
      .max(LINK_TYPE_NAME_MAX * 4)
      .optional(),
    color: z.enum(LINK_COLORS).optional(),
  })
  .strict();
/** Web UI only. `links` omitted keeps the card's extra addresses; `[]` removes them all. */
export const serviceFormSchema = serviceInputSchema.extend({
  alias: z.string().nullable().optional(),
  host: hostLinkSchema.nullable().optional(),
  links: z.array(serviceLinkSchema).max(SERVICE_LINKS_MAX).optional(),
});
export const dismissalBodySchema = z
  .object({ host: hostLinkSchema, dismissed: z.boolean() })
  .strict();
export const pinBodySchema = z.object({ pinned: z.boolean() }).strict();
/** Acknowledge what the person saw; `muteMinutes` quiets it for a while (at most a week). */
export const acknowledgeBodySchema = z
  .object({
    incidentId: z.number().int().safe().positive().nullable().optional(),
    muteMinutes: z.number().int().min(1).max(10_080).optional(),
  })
  .strict();

/** `external` marks a card that does not run on a guest; it needs `host: null` (a link clears it). */
export const hostBodySchema = z
  .object({ host: hostLinkSchema.nullable(), external: z.boolean().optional() })
  .strict()
  .refine((body) => !(body.external && body.host));

const serviceIdSchema = z.number().int().safe().positive();
const proposedServiceSchema = serviceInputSchema.extend({
  alias: z.string().nullable().optional(),
});
export const serviceProposalSchema = z.discriminatedUnion('op', [
  z
    .object({
      op: z.literal('create'),
      service: proposedServiceSchema,
      // Only used when the card's group does not exist yet; the first page when omitted.
      page: z.string().trim().min(1).max(40).optional(),
    })
    .strict(),
  z
    .object({ op: z.literal('update'), id: serviceIdSchema, service: proposedServiceSchema })
    .strict(),
  z.object({ op: z.literal('delete'), id: serviceIdSchema }).strict(),
]);

export const groupNameSchema = z.object({ name: z.string().trim().min(1).max(40) }).strict();

export const groupCreateSchema = z
  .object({
    name: z.string().trim().min(1).max(40),
    pageId: z.number().int().safe().positive().optional(),
  })
  .strict();

export const groupColumnsSchema = z
  .object({ columns: z.number().int().min(1).max(MAX_GROUP_COLUMNS).nullable() })
  .strict();

export const groupOrderSchema = z.object({ names: z.array(z.string()) }).strict();

export const serviceOrderSchema = z
  .object({
    category: z.string().min(1).max(40),
    ids: z.array(z.number().int().safe().positive()),
  })
  .strict();

export const serviceDefaultsSchema = z.object({ allowPrivate: z.boolean() }).strict();
