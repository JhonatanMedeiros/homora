import type { FastifyBaseLogger } from 'fastify';
import { AGENT_SILENT, type MeasurementTransition } from './modules/monitoring/index.js';
import { SYSTEM_ACTOR, type createAuditLog } from './core/audit.js';
import type { createInbox, createNotifications } from './modules/notifications/index.js';

/** Records a measurer failure, and notifies channels once when a remote agent goes silent. */
export function recordMeasurement(
  log: FastifyBaseLogger,
  inbox: ReturnType<typeof createInbox>,
  audit: ReturnType<typeof createAuditLog>,
  notifications: ReturnType<typeof createNotifications>,
) {
  return (transition: MeasurementTransition) => {
    const { incident } = transition;
    log.warn(
      {
        measurementIncident: incident.id,
        reason: incident.reason,
        failing: incident.failing,
        measured: incident.measured,
        ...(incident.sourceId ? { source: incident.sourceId } : {}),
      },
      transition.kind === 'down'
        ? 'monitoring cannot measure: service failures are held back'
        : 'monitoring measures again',
    );
    inbox.recordMeasurement(transition);
    if (transition.kind === 'up') notifications.cancelForMeasurement(incident.id, transition.at);
    audit.record({
      actor: SYSTEM_ACTOR,
      action: 'monitoring-measurement',
      result: transition.kind === 'down' ? 'failed' : 'ok',
      detail: `${incident.sourceId ? `${incident.sourceId}:` : ''}${incident.reason}:${incident.failing}/${incident.measured}`,
    });
    if (incident.reason !== AGENT_SILENT) {
      notifications.enqueueMeasurement(
        transition.kind,
        transition.agentName || 'Homora',
        incident.measured,
        transition.at,
        incident.id,
      );
      return;
    }
    // An agent's silence is the one measurement event sent to the channels (ADR 0045).
    notifications.enqueueAgentSilence(
      transition.kind,
      transition.agentName ?? '',
      incident.measured,
      transition.at,
      incident.id,
    );
  };
}
