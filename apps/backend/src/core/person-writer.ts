import type { FastifyRequest } from 'fastify';
import type { AuditLog } from './audit.js';

type Sessions = {
  session: (headers: FastifyRequest['headers']) => Promise<{ userId: string } | null>;
};

/** The signed-in person and a metadata-only audit line for what they changed. */
export function createPersonWriter(auth: Sessions, audit: AuditLog) {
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
export type PersonWriter = ReturnType<typeof createPersonWriter>;
