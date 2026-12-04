import { z } from 'zod';
import { AGENT_SCOPES } from './agent-scopes.js';

export const createAgentSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    scopes: z.array(z.enum(AGENT_SCOPES)).min(1).max(AGENT_SCOPES.length),
  })
  .strict();
