import type { DatabaseSync } from 'node:sqlite';
import type { Incident, IncidentUpdate } from '@homora/shared';
import type { EventBus } from '../../core/events.js';
import { createIncidentUpdateStore } from '../monitoring/index.js';
import { enqueueAlertEvents } from './alert-enqueue.js';
import type { createNotifications } from './notifications.js';

/** Called within the transaction that opens or resolves the reported incident. */
export function enqueueReportedIncident(
  db: DatabaseSync,
  kind: 'reported' | 'reported-resolved',
  incident: Incident,
  update: IncidentUpdate,
) {
  const monitor = createIncidentUpdateStore(db).monitorOf(incident.serviceId);
  if (!monitor) throw new Error('Incident monitor missing');
  enqueueAlertEvents(
    db,
    [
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
        incidentId: incident.id,
        ...(incident.endedAt === null
          ? {}
          : { outageDurationMs: incident.endedAt - incident.startedAt }),
      },
    ],
    Date.now(),
  );
}

/** Events wake the worker only after the incident transaction has committed. */
export function registerIncidentNotifications(
  events: EventBus,
  notifications: ReturnType<typeof createNotifications>,
) {
  events.subscribe('incident.reported', () => notifications.reconcile());
  events.subscribe('incident.proposed', ({ kind }) => {
    if (kind !== 'changed') notifications.reconcile();
  });
}
