import type { FastifyRequest } from 'fastify';
import type { AuditLog } from '../../core/audit.js';
import type { createAuth } from './auth.js';

export type SessionAuditor = (
  request: FastifyRequest,
  action: string,
  detail: string,
) => Promise<void>;

/** Records a change made by the signed-in person, as `user:<id>` with the request's address. */
export function createSessionAuditor(
  auth: ReturnType<typeof createAuth>,
  audit: AuditLog,
): SessionAuditor {
  return async (request, action, detail) => {
    const session = await auth.session(request.headers);
    audit.record({
      actor: session ? `user:${session.userId}` : 'user:unknown',
      action,
      result: 'ok',
      detail,
      ipAddress: request.ip,
    });
  };
}
