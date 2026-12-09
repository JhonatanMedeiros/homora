import { z } from 'zod';
import { idParams } from './common.js';
import { defineRoute } from './route.js';

const pagination = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(20),
    before: z.coerce.number().int().positive().optional(),
  })
  .strict();
const group = z
  .object({
    id: z.number().int().positive(),
    channelId: z.number().int().positive(),
    channelName: z.string().nullable(),
    state: z.enum(['open', 'closed']),
    firstAt: z.number(),
    lastAt: z.number(),
    closesAt: z.number(),
    count: z.number().int().positive(),
  })
  .strict();
const member = z
  .object({
    decisionId: z.number().int().positive(),
    eventType: z.string(),
    serviceName: z.string(),
    at: z.string(),
  })
  .strict();
export type AlertGroup = z.infer<typeof group>;
export type AlertGroupMember = z.infer<typeof member>;
export const alertGroups = {
  list: defineRoute({
    method: 'GET',
    path: '/api/alerts/groups',
    access: 'session',
    query: pagination,
    response: z.object({ items: z.array(group), nextBefore: z.number().nullable() }).strict(),
  }),
  members: defineRoute({
    method: 'GET',
    path: '/api/alerts/groups/:id/members',
    access: 'session',
    params: idParams,
    invalidParams: { status: 404, code: 'not-found' },
    query: pagination,
    response: z.object({ items: z.array(member), nextBefore: z.number().nullable() }).strict(),
  }),
};
