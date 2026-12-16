import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { monitoring } from '@homora/contracts';
import { errorBody, registerRoute } from '../../../core/http/index.js';
import type { AuditLog } from '../../../core/audit.js';
import type { createAuth } from '../../auth/index.js';
import type { createMonitoringTrustStore } from './trust.js';
import type { createServiceMonitor } from '../monitor.js';

export function registerMonitoringTrustRoutes(
  app: FastifyInstance,
  store: ReturnType<typeof createMonitoringTrustStore>,
  monitor: ReturnType<typeof createServiceMonitor>,
  auth: ReturnType<typeof createAuth>,
  audit: AuditLog,
) {
  // A changed trust store is attributed to a person, so the session is checked before the body.
  const signedIn = {
    guard: async ({ request, reply }: { request: FastifyRequest; reply: FastifyReply }) =>
      (await auth.session(request.headers))
        ? undefined
        : reply.code(401).send(errorBody('auth-required')),
  };
  const record = async (request: FastifyRequest, detail: string) => {
    const session = await auth.session(request.headers);
    audit.record({
      actor: `user:${session?.userId ?? 'unknown'}`,
      action: 'monitoring-ca-update',
      result: 'ok',
      detail,
      ipAddress: request.ip,
    });
  };
  registerRoute(app, monitoring.trust, () => {
    const { trust, invalid } = store.read();
    return { certificates: trust?.certificates ?? [], invalid };
  });
  registerRoute(
    app,
    monitoring.setTrust,
    async ({ body, request, reply }) => {
      let trust;
      try {
        trust = store.set(body.bundle);
      } catch {
        return reply.code(400).send(errorBody('invalid-ca'));
      }
      await record(request, `certificates:${trust.certificates.length}`);
      void monitor.invalidate();
      return { certificates: trust.certificates, invalid: false };
    },
    signedIn,
  );
  registerRoute(
    app,
    monitoring.removeTrust,
    async ({ request }) => {
      store.remove();
      await record(request, 'removed');
      void monitor.invalidate();
      return { certificates: [], invalid: false };
    },
    signedIn,
  );
}
