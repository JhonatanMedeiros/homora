import type { FastifyInstance } from 'fastify';
import { agents } from '@homora/contracts';
import { errorBody, registerRoute } from '../../core/http/index.js';
import type { createProposalService } from './proposals/index.js';
import type { createAuth } from '../auth/index.js';

/**
 * Which of an agent's proposals apply without review (ADR 0048). Only a signed-in person reads or
 * changes it; agents have no route or tool for it.
 */
export function registerAgentAutoApprovalRoutes(
  app: FastifyInstance,
  proposals: ReturnType<typeof createProposalService>,
  auth: ReturnType<typeof createAuth>,
) {
  registerRoute(app, agents.autoApproval, ({ params }) => ({
    categories: proposals.autoApprovalPolicy(params.id),
  }));
  registerRoute(app, agents.setAutoApproval, async ({ params, body, request, reply }) => {
    const session = await auth.session(request.headers);
    if (!session) return reply.code(401).send(errorBody('auth-required'));
    try {
      return {
        categories: proposals.setAutoApprovalPolicy(
          params.id,
          body.categories,
          `user:${session.userId}`,
        ),
      };
    } catch {
      return reply.code(404).send(errorBody('identity-not-found'));
    }
  });
}
