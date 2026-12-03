import { z } from 'zod';
import { AGENT_SCOPES } from './agent-scopes.js';

export const createAgentSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    scopes: z.array(z.enum(AGENT_SCOPES)).min(1).max(AGENT_SCOPES.length),
  })
  .strict();

export const proposalReviewSchema = z.object({ approve: z.boolean() }).strict();
export const opaqueIdSchema = z.string().regex(/^[0-9a-f]{32}$/);
