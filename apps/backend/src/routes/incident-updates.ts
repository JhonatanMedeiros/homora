import { SESSION_ROUTE } from '../core/http/route-access.js';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { Incident, IncidentUpdate } from '@homora/shared';
import { errorBody } from '../api-error.js';
import {
  incidentReportSchema,
  incidentUpdateEditSchema,
  incidentUpdateSchema,
} from '../monitoring/index.js';
import { parseId } from './params.js';
import {
  IncidentUpdateError,
  type IncidentAudit,
  type createIncidentUpdateStore,
} from '../monitoring/index.js';
import type { createAuth } from '../auth/index.js';
import type { AuditLog } from '../audit.js';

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
type UpdateParams = { id: string; incidentId: string; updateId: string };
const UPDATE_PATH = '/api/services/:id/incidents/:incidentId/updates';

function failed(reply: FastifyReply, error: unknown) {
  if (error instanceof IncidentUpdateError)
    return reply.code(STATUS[error.code]).send(errorBody(error.code));
  throw error;
}

function updateTarget(params: UpdateParams) {
  const serviceId = parseId(params.id);
  const incidentId = parseId(params.incidentId);
  const updateId = parseId(params.updateId);
  return serviceId === null || incidentId === null || updateId === null
    ? null
    : { serviceId, incidentId, updateId };
}

function registerReads(app: FastifyInstance, { updates }: Context) {
  app.get<{ Params: { id: string; incidentId: string } }>(
    UPDATE_PATH,
    SESSION_ROUTE,
    (request, reply) => {
      const serviceId = parseId(request.params.id);
      const incidentId = parseId(request.params.incidentId);
      const list =
        serviceId === null || incidentId === null ? null : updates.list(serviceId, incidentId);
      if (!list) return reply.code(404).send(errorBody('incident-not-found'));
      return reply.send({ updates: list });
    },
  );
}

function registerReports(app: FastifyInstance, { updates, writer, onWrite }: Context) {
  app.post<{ Params: { id: string } }>(
    '/api/services/:id/incidents',
    SESSION_ROUTE,
    async (request, reply) => {
      const serviceId = parseId(request.params.id);
      if (serviceId === null) return reply.code(404).send(errorBody('service-not-found'));
      const parsed = incidentReportSchema.safeParse(request.body);
      if (!parsed.success) return reply.code(400).send(errorBody('invalid-data'));
      const { actor, audit } = await writer(request);
      try {
        const result = updates.report(serviceId, parsed.data, actor, audit);
        onWrite({ kind: 'reported', ...result });
        return reply.code(201).send(result);
      } catch (error) {
        return failed(reply, error);
      }
    },
  );

  app.post<{ Params: { id: string; incidentId: string } }>(
    UPDATE_PATH,
    SESSION_ROUTE,
    async (request, reply) => {
      const serviceId = parseId(request.params.id);
      const incidentId = parseId(request.params.incidentId);
      if (serviceId === null || incidentId === null)
        return reply.code(404).send(errorBody('incident-not-found'));
      const parsed = incidentUpdateSchema.safeParse(request.body);
      if (!parsed.success) return reply.code(400).send(errorBody('invalid-data'));
      const { actor, audit } = await writer(request);
      try {
        const { incident, update, resolved } = updates.add(
          serviceId,
          incidentId,
          parsed.data,
          actor,
          audit,
        );
        onWrite(resolved ? { kind: 'resolved', incident, update } : { kind: 'changed' });
        return reply.code(201).send({ incident, update });
      } catch (error) {
        return failed(reply, error);
      }
    },
  );
}

function registerEdits(app: FastifyInstance, { updates, writer, onWrite }: Context) {
  app.patch<{ Params: UpdateParams }>(
    `${UPDATE_PATH}/:updateId`,
    SESSION_ROUTE,
    async (request, reply) => {
      const target = updateTarget(request.params);
      if (!target) return reply.code(404).send(errorBody('update-not-found'));
      const parsed = incidentUpdateEditSchema.safeParse(request.body);
      if (!parsed.success) return reply.code(400).send(errorBody('invalid-data'));
      const { audit } = await writer(request);
      try {
        const { serviceId, incidentId, updateId } = target;
        const update = updates.edit(serviceId, incidentId, updateId, parsed.data, audit);
        onWrite({ kind: 'changed' });
        return update;
      } catch (error) {
        return failed(reply, error);
      }
    },
  );

  app.delete<{ Params: UpdateParams }>(
    `${UPDATE_PATH}/:updateId`,
    SESSION_ROUTE,
    async (request, reply) => {
      const target = updateTarget(request.params);
      if (!target) return reply.code(404).send(errorBody('update-not-found'));
      const { audit } = await writer(request);
      try {
        updates.remove(target.serviceId, target.incidentId, target.updateId, audit);
        onWrite({ kind: 'changed' });
        return reply.code(204).send();
      } catch (error) {
        return failed(reply, error);
      }
    },
  );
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
