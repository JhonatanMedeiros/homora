import type { DatabaseSync } from 'node:sqlite';
import { smtpTestBody } from '@homora/contracts';
import type { createVault } from '../../core/vault.js';
import type { MonitoringService, ServiceStatus } from '../monitoring/index.js';
import { noopLog, type Log } from '../../core/logger.js';
import {
  createNotificationTransitions,
  type ReportNotificationEvent,
  readTransitionState,
} from './notification-transitions.js';
import {
  createNotificationDelivery,
  DEFAULT_ALERT_RETENTION,
  type NotificationDeliveryOptions,
} from './notification-delivery.js';
import { createSmtpSettings, sendEmail } from './smtp.js';
import { createNotificationChannels } from './notification-channels.js';
import { createHeartbeatAnnouncement } from './notification-heartbeats.js';
import { cancelIncidentFollowUps, cancelMeasurementFollowUps } from './alert-follow-up-cancel.js';

type Vault = ReturnType<typeof createVault>;

function publishTransitions(
  db: DatabaseSync,
  delivery: ReturnType<typeof createNotificationDelivery>,
  services: MonitoringService[],
  states: Record<number, ServiceStatus>,
) {
  if (services.length === 0) return;
  db.exec('BEGIN IMMEDIATE');
  try {
    const { saved, limits } = readTransitionState(db);
    const tracker = createNotificationTransitions(
      300_000,
      saved.map(([id, value]) => [id, value]),
      (id) => limits.get(id) ?? { failureThreshold: 1, recoveryThreshold: 1 },
    );
    const events = tracker.observe(services, states);
    db.prepare('DELETE FROM notification_states').run();
    const insert = db.prepare('INSERT INTO notification_states(service_id,state) VALUES(?,?)');
    for (const [id, state] of tracker.snapshot()) insert.run(id, JSON.stringify(state));
    delivery.enqueue(events);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
  delivery.kick();
}

function agentSilenceEvent(
  kind: 'down' | 'up',
  agent: string,
  monitors: number,
  at: number,
  incidentId: number,
) {
  return {
    event: kind,
    service: { id: 0, name: agent, category: '' },
    status: kind === 'down' ? ('unavailable' as const) : ('available' as const),
    reason: kind === 'down' ? ('agent-silent' as const) : ('agent-reporting' as const),
    httpStatus: null,
    latencyMs: null,
    at: new Date(at).toISOString(),
    agent: { monitors, incidentId },
  };
}

function measurementEvent(
  kind: 'down' | 'up',
  source: string,
  monitors: number,
  at: number,
  incidentId: number,
) {
  return {
    event: kind,
    service: { id: 0, name: source, category: '' },
    status: kind === 'down' ? ('unavailable' as const) : ('available' as const),
    reason:
      kind === 'down' ? ('measurement-unavailable' as const) : ('measurement-restored' as const),
    httpStatus: null,
    latencyMs: null,
    at: new Date(at).toISOString(),
    measurement: { incidentId, monitors },
  };
}

function measurementPublishers(delivery: ReturnType<typeof createNotificationDelivery>) {
  return {
    enqueueAgentSilence(
      kind: 'down' | 'up',
      agent: string,
      monitors: number,
      at: number,
      incidentId: number,
    ) {
      delivery.enqueue([agentSilenceEvent(kind, agent, monitors, at, incidentId)]);
      queueMicrotask(delivery.kick);
    },
    enqueueMeasurement(
      kind: 'down' | 'up',
      source: string,
      monitors: number,
      at: number,
      incidentId: number,
    ) {
      delivery.enqueue([measurementEvent(kind, source, monitors, at, incidentId)]);
      queueMicrotask(delivery.kick);
    },
  };
}

export function createNotifications(
  db: DatabaseSync,
  vault?: Vault,
  log: Log = noopLog,
  deliveryOptions?: NotificationDeliveryOptions,
) {
  const channels = createNotificationChannels(db, vault);
  const smtp = createSmtpSettings(db, vault);
  const delivery = createNotificationDelivery(db, channels, log, smtp, deliveryOptions);
  return {
    smtpGet: smtp.get,
    smtpSave: smtp.save,
    async smtpTest(input: unknown) {
      const { recipient } = smtpTestBody.parse(input);
      await sendEmail(smtp, [recipient], 'Homora test', 'Homora test');
    },
    list: channels.list,
    save: channels.save,
    remove: channels.remove,
    test: delivery.test,
    sendCapacity: delivery.sendCapacity,
    reconcile: delivery.kick,
    retentionPolicy: deliveryOptions?.retention ?? DEFAULT_ALERT_RETENTION,
    cancelForIncident: (id: number, at: number) => cancelIncidentFollowUps(db, id, at),
    cancelForMeasurement: (id: number, at: number) => cancelMeasurementFollowUps(db, id, at),
    publish(services: MonitoringService[], states: Record<number, ServiceStatus>) {
      publishTransitions(db, delivery, services, states);
    },
    /** A manual incident was opened or resolved; `url` is the card's address, if it has one. */
    announce(event: ReportNotificationEvent, url: string | null) {
      delivery.publish([event], [{ id: event.service.id, url }]);
    },
    publishHeartbeat: createHeartbeatAnnouncement(db, delivery),
    ...measurementPublishers(delivery),
    stop: delivery.stop,
  };
}
