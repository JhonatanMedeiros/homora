import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { alertTransfer } from '@homora/contracts';
import { MAX_TRANSFER_CHARS } from '@homora/shared';
import { errorBody, registerRoute } from '../../../core/http/index.js';
import type { createAuth } from '../../auth/index.js';
import { exportPortableAlerts } from './alert-transfer.js';
import { applyPortableAlerts, previewPortableAlerts } from './alert-transfer-import.js';

const transferLimit = { bodyLimit: MAX_TRANSFER_CHARS * 4 + 4096 };

export function registerAlertTransferRoutes(
  app: FastifyInstance,
  db: DatabaseSync,
  auth: ReturnType<typeof createAuth>,
) {
  registerRoute(app, alertTransfer.export, ({ reply }) => {
    try {
      return exportPortableAlerts(db);
    } catch {
      return reply.code(400).send(errorBody('invalid-data'));
    }
  });
  registerRoute(
    app,
    alertTransfer.preview,
    ({ body }) => previewPortableAlerts(db, body.document, body.mapping),
    transferLimit,
  );
  registerRoute(
    app,
    alertTransfer.apply,
    async ({ body, request, reply }) => {
      const session = await auth.session(request.headers);
      const result = applyPortableAlerts(db, body.document, body.mapping, body.expectedToken, {
        actor: `user:${session?.userId ?? 'unknown'}`,
        ipAddress: request.ip,
        at: Date.now(),
      });
      if (result.status === 'stale') return reply.code(409).send(errorBody('config-changed'));
      return { created: result.created };
    },
    transferLimit,
  );
}
