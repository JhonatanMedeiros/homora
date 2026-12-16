import { incidents } from '@homora/contracts';
import { errorBody, registerRoute } from '../../../core/http/index.js';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { Incident, IncidentUpdate } from '@homora/shared';
import { IncidentUpdateError, type IncidentAudit } from '../incident-update-rows.js';
import { type createIncidentUpdateStore } from '../incident-updates.js';
import type { createAuth } from '../../auth/index.js';
import type { AuditLog } from '../../../core/audit.js';

/** What changed, for the caches, the banner and the notification channels. */
export type IncidentWrite =
  | { kind: 'reported'; incident: Incident; update: IncidentUpdate }
  | { kind: 'resolved'; incident: Incident; update: IncidentUpdate }
  | { kind: 'changed' };

const STATUS: Record<IncidentUpdateError['code'], number> = {
  'service-not-found': 404,
  'incident-not-found': 404,
  'update-not-found': 404,
  'manual-incident-open': 409,
  'report-cannot-resolve': 400,
  'too-many-updates': 409,
  'update-not-deletable': 409,
};

type Store = ReturnType<typeof createIncidentUpdateStore>;
type Context = {
  updates: Store;
  /** The signed-in person and the audit callback for their write. */
  writer: (request: FastifyRequest) => Promise<{ actor: `user:${string}`; audit: IncidentAudit }>;
  onWrite: (write: IncidentWrite) => void;
};
function failed(reply: FastifyReply, error: unknown) {
  if (error instanceof IncidentUpdateError)
    return reply.code(STATUS[error.code]).send(errorBody(error.code));
  throw error;
}

function registerReads(app: FastifyInstance, { updates }: Context) {
  registerRoute(app, incidents.updates, ({ params, reply }) => {
    const list = updates.list(params.id, params.incidentId);
    return list ? { updates: list } : reply.code(404).send(errorBody('incident-not-found'));
  });
}

function registerReports(app: FastifyInstance, { updates, writer, onWrite }: Context) {
  registerRoute(app, incidents.report, async ({ params, body, request, reply }) => {
    const { actor, audit } = await writer(request);
    try {
      const result = updates.report(params.id, body, actor, audit);
      onWrite({ kind: 'reported', ...result });
      return result;
    } catch (error) {
      return failed(reply, error);
    }
  });
  registerRoute(app, incidents.addUpdate, async ({ params, body, request, reply }) => {
    const { actor, audit } = await writer(request);
    try {
      const { incident, update, resolved } = updates.add(
        params.id,
        params.incidentId,
        body,
        actor,
        audit,
      );
      onWrite(resolved ? { kind: 'resolved', incident, update } : { kind: 'changed' });
      return { incident, update };
    } catch (error) {
      return failed(reply, error);
    }
  });
}

function registerEdits(app: FastifyInstance, { updates, writer, onWrite }: Context) {
  registerRoute(app, incidents.editUpdate, async ({ params, body, request, reply }) => {
    const { audit } = await writer(request);
    try {
      const update = updates.edit(params.id, params.incidentId, params.updateId, body, audit);
      onWrite({ kind: 'changed' });
      return update;
    } catch (error) {
      return failed(reply, error);
    }
  });
  registerRoute(app, incidents.removeUpdate, async ({ params, request, reply }) => {
    const { audit } = await writer(request);
    try {
      updates.remove(params.id, params.incidentId, params.updateId, audit);
      onWrite({ kind: 'changed' });
    } catch (error) {
      return failed(reply, error);
    }
  });
}

/**
 * Updates people write on incidents and incidents they report by hand (ADR 0044). Only the
 * signed-in web UI writes them; imports never do, and agents only through a reviewed proposal.
 */
export function registerIncidentUpdateRoutes(
  app: FastifyInstance,
  updates: Store,
  auth: ReturnType<typeof createAuth>,
  audit: AuditLog,
  onWrite: (write: IncidentWrite) => void,
) {
  const writer: Context['writer'] = async (request) => {
    const session = await auth.session(request.headers as never);
    const actor = `user:${session?.userId ?? 'unknown'}` as const;
    return {
      actor,
      audit: ({ action, detail }) =>
        audit.record({ actor, action, result: 'ok', detail, ipAddress: request.ip }),
    };
  };
  const context = { updates, writer, onWrite };
  registerReads(app, context);
  registerReports(app, context);
  registerEdits(app, context);
}
