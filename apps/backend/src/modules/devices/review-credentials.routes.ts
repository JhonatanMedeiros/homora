import { reviewDevices as routes } from '@homora/contracts';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { errorBody, registerRoute } from '../../core/http/index.js';
import type { AuditLog } from '../../core/audit.js';
import type { createAuth } from '../auth/index.js';
import type { createDeviceReviewStore } from './review-credentials.js';

export function registerReviewCredentialRoutes(
  app: FastifyInstance,
  credentials: ReturnType<typeof createDeviceReviewStore>,
  auth: ReturnType<typeof createAuth>,
  audit: AuditLog,
) {
  const record = (request: FastifyRequest, actor: string, action: string, id: string) => {
    audit.record({
      actor,
      action,
      result: 'ok',
      detail: id,
      ipAddress: request.ip,
    });
  };
  registerRoute(app, routes.list, ({ reply }) => {
    reply.header('Cache-Control', 'no-store');
    return { devices: credentials.list() };
  });
  registerRoute(app, routes.issue, async ({ body, request, reply }) => {
    if (!request.headers.origin?.startsWith('https://'))
      return reply.code(403).send(errorBody('origin-not-allowed'));
    const session = await auth.session(request.headers);
    if (!session) return reply.code(401).send(errorBody('auth-required'));
    let issued: ReturnType<typeof credentials.issue>;
    try {
      issued = credentials.issue(body.deviceId, body.name);
    } catch {
      return reply.code(409).send(errorBody('invalid-data'));
    }
    record(request, `user:${session.userId}`, 'device-review-create', issued.id);
    reply.header('Cache-Control', 'no-store');
    return issued;
  });
  registerRoute(app, routes.revoke, async ({ params, request, reply }) => {
    const session = await auth.session(request.headers);
    if (!session) return reply.code(401).send(errorBody('auth-required'));
    if (!credentials.revoke(params.id)) return reply.code(404).send(errorBody('not-found'));
    record(request, `user:${session.userId}`, 'device-review-revoke', params.id);
    return reply.code(204).send();
  });
}
