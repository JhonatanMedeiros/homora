import type { FastifyInstance } from 'fastify';
import type { DatabaseSync } from 'node:sqlite';
import type { EventBus } from '../../core/events.js';
import type { Log } from '../../core/logger.js';
import type { createInbox } from './inbox/index.js';
import { registerInboxRoutes } from './inbox/index.js';
import type { createNotifications } from './notifications.js';
import { registerNotificationRoutes } from './notifications.routes.js';
import { registerAlertRoutes } from './alerts.routes.js';
import { registerIncidentNotifications } from './incident-notifications.js';

export type NotificationsModuleDependencies = {
  sqlite: DatabaseSync;
  auth: Parameters<typeof registerAlertRoutes>[2];
  events: EventBus;
  log: Log;
  notifications: ReturnType<typeof createNotifications>;
  inbox: ReturnType<typeof createInbox>;
};

/** Notification channels and the inbox; reported incidents reach the channels (ADR 0044). */
export function registerNotificationsModule(
  app: FastifyInstance,
  { sqlite, auth, events, notifications, inbox }: NotificationsModuleDependencies,
) {
  registerNotificationRoutes(app, notifications);
  registerAlertRoutes(app, sqlite, auth, notifications.reconcile, notifications.retentionPolicy);
  registerInboxRoutes(app, inbox);
  registerIncidentNotifications(events, notifications);
}
