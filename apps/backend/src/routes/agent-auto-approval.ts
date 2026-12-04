import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AUTO_APPROVAL_CATEGORIES } from '@homora/shared';
import type { createProposalService } from '../proposals/index.js';
import { opaqueIdSchema } from '../agents/http-schemas.js';
import { errorBody } from '../api-error.js';
import type { createAuth } from '../auth/index.js';

const policySchema = z
  .object({
    categories: z.array(z.enum(AUTO_APPROVAL_CATEGORIES)).max(AUTO_APPROVAL_CATEGORIES.length),
  })
  .strict();

/**
 * Which of an agent's proposals apply without review (ADR 0048). Only a signed-in person reads or
 * changes it; agents have no route or tool for it.
 */
export function registerAgentAutoApprovalRoutes(
  app: FastifyInstance,
  proposals: ReturnType<typeof createProposalService>,
  auth: ReturnType<typeof createAuth>,
) {
  app.get<{ Params: { id: string } }>('/api/agents/:id/auto-approval', async (request, reply) => {
    if (!opaqueIdSchema.safeParse(request.params.id).success)
      return reply.code(404).send(errorBody('identity-not-found'));
    return { categories: proposals.autoApprovalPolicy(request.params.id) };
  });
  app.put<{ Params: { id: string } }>('/api/agents/:id/auto-approval', async (request, reply) => {
    if (!opaqueIdSchema.safeParse(request.params.id).success)
      return reply.code(404).send(errorBody('identity-not-found'));
    const parsed = policySchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send(errorBody('invalid-data'));
    const session = await auth.session(request.headers);
    if (!session) return reply.code(401).send(errorBody('auth-required'));
    try {
      return {
        categories: proposals.setAutoApprovalPolicy(
          request.params.id,
          parsed.data.categories,
          `user:${session.userId}`,
        ),
      };
    } catch {
      return reply.code(404).send(errorBody('identity-not-found'));
    }
  });
}
