import { SESSION_ROUTE } from '../core/http/route-access.js';
import type { FastifyInstance } from 'fastify';
import type { createNotifications } from '../notifications/index.js';
import { parseId } from './params.js';
import { errorBody } from '../api-error.js';

function registerSmtpRoutes(
  app: FastifyInstance,
  notifications: ReturnType<typeof createNotifications>,
) {
  app.get('/api/notifications/smtp', SESSION_ROUTE, (_request, reply) =>
    reply.send(notifications.smtpGet()),
  );
  app.put('/api/notifications/smtp', SESSION_ROUTE, async (request, reply) => {
    try {
      return notifications.smtpSave(request.body);
    } catch {
      return reply.code(400).send(errorBody('invalid-data'));
    }
  });
  app.post('/api/notifications/smtp/test', SESSION_ROUTE, async (request, reply) => {
    try {
      await notifications.smtpTest(request.body);
      return { ok: true };
    } catch {
      return reply.code(502).send(errorBody('notification-delivery-failed'));
    }
  });
}

function registerChannelListRoutes(
  app: FastifyInstance,
  notifications: ReturnType<typeof createNotifications>,
) {
  app.get('/api/notifications/channels', SESSION_ROUTE, async () => notifications.list());
  app.post('/api/notifications/channels', SESSION_ROUTE, async (request, reply) => {
    try {
      return reply.code(201).send(notifications.save(request.body));
    } catch {
      return reply.code(400).send(errorBody('invalid-data'));
    }
  });
}

export function registerNotificationRoutes(
  app: FastifyInstance,
  notifications: ReturnType<typeof createNotifications>,
) {
  registerSmtpRoutes(app, notifications);
  registerChannelListRoutes(app, notifications);
  app.put<{ Params: { id: string } }>(
    '/api/notifications/channels/:id',
    SESSION_ROUTE,
    async (request, reply) => {
      const id = parseId(request.params.id);
      if (id === null) return reply.code(404).send(errorBody('not-found'));
      try {
        return notifications.save(request.body, id) ?? reply.code(404).send(errorBody('not-found'));
      } catch {
        return reply.code(400).send(errorBody('invalid-data'));
      }
    },
  );
  app.delete<{ Params: { id: string } }>(
    '/api/notifications/channels/:id',
    SESSION_ROUTE,
    async (request, reply) => {
      const id = parseId(request.params.id);
      return id !== null && notifications.remove(id)
        ? { ok: true }
        : reply.code(404).send(errorBody('not-found'));
    },
  );
  app.post<{ Params: { id: string } }>(
    '/api/notifications/channels/:id/test',
    SESSION_ROUTE,
    async (request, reply) => {
      const id = parseId(request.params.id);
      if (id === null) return reply.code(404).send(errorBody('not-found'));
      try {
        const result = await notifications.test(id);
        if (result === undefined) return reply.code(404).send(errorBody('not-found'));
        if (result === null) return { ok: true };
        return reply
          .code(502)
          .send({ ...errorBody('notification-delivery-failed'), ok: false, error: result });
      } catch (error) {
        request.log.warn({ err: error, channel: id }, 'notification test could not be delivered');
        return reply.code(502).send({ ...errorBody('notification-delivery-failed'), ok: false });
      }
    },
  );
}
