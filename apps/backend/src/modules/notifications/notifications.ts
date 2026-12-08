import type { DatabaseSync } from 'node:sqlite';
import type { createVault } from '../../core/vault.js';
import type { MonitoringService, ServiceStatus } from '../monitoring/index.js';
import { noopLog, type Log } from '../../core/logger.js';
import {
  createNotificationTransitions,
  type ReportNotificationEvent,
  readTransitionState,
} from './notification-transitions.js';
import { createNotificationDelivery } from './notification-delivery.js';
import { smtpTestBody } from '@homora/contracts';
import { createHeartbeatAnnouncement } from './notification-heartbeats.js';
import { createSmtpSettings, sendEmail } from './smtp.js';
import { createNotificationChannels } from './notification-channels.js';

type Vault = ReturnType<typeof createVault>;

export function createNotifications(db: DatabaseSync, vault?: Vault, log: Log = noopLog) {
  const channels = createNotificationChannels(db, vault);
  const smtp = createSmtpSettings(db, vault);
  const delivery = createNotificationDelivery(db, channels, log, smtp);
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
    publish(services: MonitoringService[], states: Record<number, ServiceStatus>) {
      if (services.length === 0) return;
      const { saved, limits } = readTransitionState(db);
      const tracker = createNotificationTransitions(
        300_000,
        saved.map(([id, value]) => [id, value]),
        (id) => limits.get(id) ?? { failureThreshold: 1, recoveryThreshold: 1 },
      );
      const events = tracker.observe(services, states);
      db.exec('BEGIN IMMEDIATE');
      try {
        db.prepare('DELETE FROM notification_states').run();
        const insert = db.prepare('INSERT INTO notification_states(service_id,state) VALUES(?,?)');
        for (const [id, state] of tracker.snapshot()) insert.run(id, JSON.stringify(state));
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
      delivery.publish(events, services);
    },
    /** A manual incident was opened or resolved; `url` is the card's address, if it has one. */
    announce(event: ReportNotificationEvent, url: string | null) {
      delivery.publish([event], [{ id: event.service.id, url }]);
    },
    publishHeartbeat: createHeartbeatAnnouncement(db, delivery),
    /**
     * One message to every enabled channel when a remote agent stops or resumes reporting, instead
     * of one per monitor it holds (ADR 0045). Carries the agent's name and count, no check names.
     */
    publishAgentSilence(kind: 'down' | 'up', agent: string, monitors: number, at: number) {
      delivery.publish(
        [
          {
            event: kind,
            service: { id: 0, name: agent, category: '' },
            status: kind === 'down' ? 'unavailable' : 'available',
            reason: kind === 'down' ? 'agent-silent' : 'agent-reporting',
            httpStatus: null,
            latencyMs: null,
            at: new Date(at).toISOString(),
            agent: { monitors },
          },
        ],
        [],
      );
    },
    stop: delivery.stop,
  };
}
