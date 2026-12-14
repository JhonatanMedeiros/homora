import type { FastifyReply, FastifyRequest } from 'fastify';
import type { AuditLog } from '../../core/audit.js';
import { errorBody } from '../../core/http/index.js';
import type { createAuth } from '../auth/index.js';
import { KnowledgeError } from './errors.js';

/** Turns a refusal into its response; anything else is left to the error handler. */
export function answer<T>(reply: FastifyReply, work: () => T) {
  try {
    return work();
  } catch (error) {
    if (error instanceof KnowledgeError)
      return reply.code(error.status).send(errorBody(error.code));
    throw error;
  }
}

/** The signed-in person and a metadata-only audit line for what they changed. */
export function createKnowledgeWriter(auth: ReturnType<typeof createAuth>, audit: AuditLog) {
  return async (request: FastifyRequest) => {
    const session = await auth.session(request.headers);
    const actor = `user:${session?.userId ?? 'unknown'}`;
    return {
      actor,
      /** `detail` is an id, never any text somebody wrote. */
      record(action: string, detail: string) {
        audit.record({ actor, action, result: 'ok', detail, ipAddress: request.ip });
      },
    };
  };
}
export type KnowledgeWriter = ReturnType<typeof createKnowledgeWriter>;
