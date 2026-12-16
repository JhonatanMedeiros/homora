import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { agents, opaqueIdSchema, proposals as routes } from '@homora/contracts';
import { errorBody, registerRoute } from '../../core/http/index.js';
import { RevertError, type createProposalService } from './proposals/index.js';
import { type createServiceMonitor, MaintenanceError } from '../monitoring/index.js';
import type { createAuth } from '../auth/index.js';
import type { AuditLog } from '../../core/audit.js';

function maintenanceError(error: unknown) {
  const code =
    error instanceof MaintenanceError ? error.code : error instanceof Error ? error.message : '';
  if (code === 'overlap') return 'maintenance-overlap' as const;
  if (code === 'invalid-window') return 'invalid-data' as const;
  if (code === 'service-not-found' || code === 'maintenance-not-found') return code;
  return null;
}

type Proposals = ReturnType<typeof createProposalService>;

const RECREATE_ERRORS = {
  'Service not found': 'service-not-found',
  'Group not found': 'group-not-found',
  'Group not empty': 'group-not-empty',
  'Connection not found': 'integration-not-found',
  'Widget not found': 'widget-not-found',
  'Identity unavailable': 'identity-not-found',
  'Proposal diff changed': 'config-changed',
  'Pending proposal limit reached': 'proposal-limit',
  'Invalid order': 'batch-conflict',
  'Invalid move': 'batch-conflict',
} as const;
const messageOf = (error: unknown) => (error instanceof Error ? error.message : '');
const revertError = (error: unknown) =>
  error instanceof RevertError && error.code !== 'proposal-not-approved'
    ? error.code
    : messageOf(error) === 'Configuration has changed'
      ? 'config-changed'
      : 'proposal-unavailable';
const refreshError = (error: unknown) => {
  const message = messageOf(error);
  return message === 'Target is gone'
    ? 'proposal-target-gone'
    : message === 'Proposal is not stale'
      ? 'proposal-not-stale'
      : 'proposal-unavailable';
};
const reviewError = (error: unknown, batch: boolean) =>
  maintenanceError(error) ??
  (messageOf(error) === 'Configuration has changed'
    ? 'config-changed'
    : batch && messageOf(error) === 'Batch changes conflict'
      ? 'batch-conflict'
      : 'proposal-unavailable');

const noStore = (reply: FastifyReply) => reply.header('Cache-Control', 'no-store');

export function registerAgentProposalRoutes(
  app: FastifyInstance,
  proposals: Proposals,
  monitor: ReturnType<typeof createServiceMonitor>,
  auth: ReturnType<typeof createAuth>,
  audit: AuditLog,
) {
  /** The reviewer, recorded as the signed-in account; null once the reply is sent. */
  const reviewer = async (request: FastifyRequest, reply: FastifyReply) => {
    const session = await auth.session(request.headers);
    if (session) return `user:${session.userId}`;
    void reply.code(401).send(errorBody('auth-required'));
    return null;
  };
  registerRoute(app, routes.list, () => proposals.list());
  registerRoute(app, routes.settings, () => ({ ttlMinutes: proposals.proposalTtlMinutes() }));
  registerRoute(
    app,
    routes.setSettings,
    async ({ body, request, reply }) => {
      const who = await reviewer(request, reply);
      if (!who) return reply;
      proposals.setProposalTtlMinutes(body.ttlMinutes, who);
      return { ttlMinutes: body.ttlMinutes };
    },
    {
      // The session is checked before the body.
      guard: async ({ request, reply }) =>
        (await auth.session(request.headers))
          ? undefined
          : reply.code(401).send(errorBody('auth-required')),
    },
  );
  registerRoute(app, routes.recreate, async ({ params, request, reply }) => {
    const who = await reviewer(request, reply);
    if (!who) return reply;
    if (!opaqueIdSchema.safeParse(params.id).success)
      return reply.code(404).send(errorBody('proposal-unavailable'));
    try {
      return proposals.recreate(params.id, who);
    } catch (error) {
      const code =
        RECREATE_ERRORS[messageOf(error) as keyof typeof RECREATE_ERRORS] ?? 'proposal-unavailable';
      return reply.code(409).send(errorBody(code));
    }
  });
  registerRoute(app, routes.refreshStale, async ({ request, reply }) => {
    const who = await reviewer(request, reply);
    if (!who) return reply;
    noStore(reply);
    return proposals.refreshStale(who);
  });
  registerRoute(app, routes.refresh, async ({ params, request, reply }) => {
    const who = await reviewer(request, reply);
    if (!who) return reply;
    if (!opaqueIdSchema.safeParse(params.id).success)
      return reply.code(404).send(errorBody('proposal-unavailable'));
    try {
      noStore(reply);
      return proposals.refresh(params.id, who);
    } catch (error) {
      return reply.code(409).send(errorBody(refreshError(error)));
    }
  });
  registerAgentRoutes(app, proposals, auth, audit);
  registerRoute(app, routes.reviewBatch, async ({ params, body, request, reply }) => {
    const who = await reviewer(request, reply);
    if (!who) return reply;
    try {
      const state = proposals.decideBatch(params.id, body.approve, who);
      if (state === 'approved') void monitor.invalidate();
      noStore(reply);
      return { state };
    } catch (error) {
      return reply.code(409).send(errorBody(reviewError(error, true)));
    }
  });
  for (const [contract, batch] of [
    [routes.undoBatch, true],
    [routes.undo, false],
  ] as const)
    registerRoute(app, contract, async ({ params, request, reply }) => {
      const who = await reviewer(request, reply);
      if (!who) return reply;
      try {
        const state = proposals.undoRejection(params.id, batch, who);
        noStore(reply);
        return { state };
      } catch {
        return reply.code(409).send(errorBody('proposal-unavailable'));
      }
    });
  // Undo of an approved agent change (the inbox action after an auto-approval, ADR 0048).
  registerRoute(app, routes.revert, async ({ params, request, reply }) => {
    const who = await reviewer(request, reply);
    if (!who) return reply;
    try {
      const proposalId = proposals.revertNow(params.id, who);
      void monitor.invalidate();
      noStore(reply);
      return { state: 'reverted' as const, proposalId };
    } catch (error) {
      return reply.code(409).send(errorBody(revertError(error)));
    }
  });
  registerRoute(app, routes.revertPreview, async ({ params, request, reply }) => {
    const who = await reviewer(request, reply);
    if (!who) return reply;
    noStore(reply);
    return { status: proposals.previewRevert(params.id, who) };
  });
  registerRoute(app, routes.review, async ({ params, body, request, reply }) => {
    try {
      const who = await reviewer(request, reply);
      if (!who) return reply;
      const state = proposals.decide(params.id, body.approve, who);
      if (state === 'approved') void monitor.invalidate();
      noStore(reply);
      return typeof state === 'string' ? { state } : state;
    } catch (error) {
      return reply.code(409).send(errorBody(reviewError(error, false)));
    }
  });
}

function registerAgentRoutes(
  app: FastifyInstance,
  proposals: Proposals,
  auth: ReturnType<typeof createAuth>,
  audit: AuditLog,
) {
  const agentName = (id: string) => proposals.listAgents().find((row) => row.id === id)?.name;
  const recordAgentEvent = async (
    request: FastifyRequest,
    action: string,
    name: string | undefined,
  ) => {
    const session = await auth.session(request.headers);
    if (session)
      audit.record({
        actor: `user:${session.userId}`,
        action,
        result: 'ok',
        detail: name,
        ipAddress: request.ip,
      });
  };
  // The scopes include those of the installed integrations, so the server's schema checks the body.
  registerRoute(app, agents.issue, async ({ body, request, reply }) => {
    try {
      const issued = proposals.issue(body.name, body.scopes);
      await recordAgentEvent(request, 'agent-issue', issued.name);
      return issued;
    } catch {
      return reply.code(400).send(errorBody('identity-invalid'));
    }
  });
  registerRoute(app, agents.list, () => proposals.listAgents());
  registerRoute(app, agents.revoke, async ({ params, request }) => {
    const name = agentName(params.id);
    proposals.revoke(params.id);
    await recordAgentEvent(request, 'agent-revoke', name);
    return { ok: true as const };
  });
  registerRoute(app, agents.rotate, async ({ params, request, reply }) => {
    try {
      const token = proposals.rotate(params.id);
      await recordAgentEvent(request, 'agent-rotate', agentName(params.id));
      reply.header('Cache-Control', 'no-store');
      return { token };
    } catch {
      return reply.code(404).send(errorBody('identity-not-found'));
    }
  });
}
