import type { FastifyInstance } from 'fastify';
import type { DatabaseSync } from 'node:sqlite';
import type { Incident, IncidentUpdate } from '@homora/shared';
import type { EventBus } from '../../core/events.js';
import type { Log } from '../../core/logger.js';
import { createIncidentUpdateStore } from '../monitoring/index.js';
import type { createInbox } from './inbox.js';
import { registerInboxRoutes } from './inbox.routes.js';
import type { createNotifications } from './notifications.js';
import { registerNotificationRoutes } from './notifications.routes.js';

export type NotificationsModuleDependencies = {
  sqlite: DatabaseSync;
  events: EventBus;
  log: Log;
  notifications: ReturnType<typeof createNotifications>;
  inbox: ReturnType<typeof createInbox>;
};

/** Notification channels and the inbox; reported incidents reach the channels (ADR 0044). */
export function registerNotificationsModule(
  app: FastifyInstance,
  { sqlite, events, log, notifications, inbox }: NotificationsModuleDependencies,
) {
  registerNotificationRoutes(app, notifications);
  registerInboxRoutes(app, inbox);
  const incidentUpdates = createIncidentUpdateStore(sqlite);
  const announceReport = (
    kind: 'reported' | 'reported-resolved',
    incident: Incident,
    update: IncidentUpdate,
  ) => {
    const monitor = incidentUpdates.monitorOf(incident.serviceId);
    if (!monitor) return;
    try {
      notifications.announce(
        {
          event: kind,
          service: { id: monitor.id, name: monitor.name, category: monitor.category },
          status: null,
          reason: 'manual',
          httpStatus: null,
          latencyMs: null,
          at: new Date(update.createdAt).toISOString(),
          phase: update.phase,
          message: update.message,
          ...(incident.endedAt === null
            ? {}
            : { outageDurationMs: incident.endedAt - incident.startedAt }),
        },
        monitor.url,
      );
    } catch (error) {
      log.error({ err: error }, 'could not queue incident notifications');
    }
  };
  events.subscribe('incident.reported', ({ kind, incident, update }) =>
    announceReport(kind, incident, update),
  );
  events.subscribe('incident.proposed', ({ kind, serviceId, incidentId }) => {
    if (kind === 'changed') return;
    const incident = incidentUpdates.findIncident(serviceId, incidentId);
    const updates = incidentUpdates.list(serviceId, incidentId) ?? [];
    // A report's first update is the report; only a `resolved` update closes it.
    const update =
      kind === 'reported' ? updates[0] : updates.find((row) => row.phase === 'resolved');
    if (incident && update)
      announceReport(kind === 'reported' ? 'reported' : 'reported-resolved', incident, update);
  });
}
