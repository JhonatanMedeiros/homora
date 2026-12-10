import type { FastifyInstance } from 'fastify';
import { notifications as routes } from '@homora/contracts';
import { errorBody, registerRoute } from '../../core/http/index.js';
import type { createNotifications } from './notifications.js';
import { ChannelTestRateLimitError } from './alert-delivery-store.js';

type Notifications = ReturnType<typeof createNotifications>;

function registerSmtpRoutes(app: FastifyInstance, notifications: Notifications) {
  registerRoute(app, routes.smtp, () => notifications.smtpGet());
  registerRoute(app, routes.setSmtp, ({ body, reply }) => {
    try {
      return notifications.smtpSave(body);
    } catch {
      return reply.code(400).send(errorBody('invalid-data'));
    }
  });
  registerRoute(app, routes.testSmtp, async ({ body, reply }) => {
    try {
      await notifications.smtpTest(body);
      return { ok: true as const };
    } catch {
      return reply.code(502).send(errorBody('notification-delivery-failed'));
    }
  });
}

function registerChannelListRoutes(app: FastifyInstance, notifications: Notifications) {
  registerRoute(app, routes.channels, () => notifications.list());
  registerRoute(app, routes.createChannel, ({ body, reply }) => {
    try {
      // A new channel has no stored row to miss.
      return notifications.save(body) ?? reply.code(500).send(errorBody('internal-error'));
    } catch {
      return reply.code(400).send(errorBody('invalid-data'));
    }
  });
}

export function registerNotificationRoutes(app: FastifyInstance, notifications: Notifications) {
  registerSmtpRoutes(app, notifications);
  registerChannelListRoutes(app, notifications);
  registerRoute(app, routes.updateChannel, ({ params, body, reply }) => {
    try {
      return notifications.save(body, params.id) ?? reply.code(404).send(errorBody('not-found'));
    } catch {
      return reply.code(400).send(errorBody('invalid-data'));
    }
  });
  registerRoute(app, routes.removeChannel, ({ params, reply }) =>
    notifications.remove(params.id)
      ? { ok: true as const }
      : reply.code(404).send(errorBody('not-found')),
  );
  registerRoute(app, routes.testChannel, async ({ params, request, reply }) => {
    try {
      const result = await notifications.test(params.id);
      if (result === undefined) return reply.code(404).send(errorBody('not-found'));
      if (result === null) return { ok: true as const };
      return reply
        .code(502)
        .send({ ...errorBody('notification-delivery-failed'), ok: false, error: result });
    } catch (error) {
      if (error instanceof ChannelTestRateLimitError)
        return reply.code(429).send(errorBody('too-many-attempts'));
      request.log.warn({ channel: params.id }, 'notification test could not be delivered');
      return reply.code(502).send({ ...errorBody('notification-delivery-failed'), ok: false });
    }
  });
}
