import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import type { createVault } from '../vault.js';
import type { Service } from '@homora/shared';
import type { ServiceStatus } from '../monitoring/index.js';
import { noopLog, type Log } from '../logger.js';
import {
  createNotificationTransitions,
  type ReportNotificationEvent,
} from './notification-transitions.js';
import { createNotificationDelivery } from './notification-delivery.js';
import { createSmtpSettings, mailbox } from './smtp-settings.js';
import { sendEmail } from './smtp-delivery.js';
import { createNotificationChannels } from './notification-channels.js';

const stateSchema = z
  .object({
    signature: z.string(),
    attempt: z.string(),
    status: z.enum(['available', 'unavailable', 'unknown']),
    lastDown: z.number().nullable(),
    notifiedDown: z.boolean(),
    failures: z.number().int().nonnegative().optional(),
    oks: z.number().int().nonnegative().optional(),
    outageStartedAt: z.number().optional(),
  })
  .strict();
type Vault = ReturnType<typeof createVault>;

export function createNotifications(db: DatabaseSync, vault?: Vault, log: Log = noopLog) {
  const channels = createNotificationChannels(db, vault);
  const smtp = createSmtpSettings(db, vault);
  const delivery = createNotificationDelivery(db, channels, log, smtp);
  return {
    smtpGet: smtp.get,
    smtpSave: smtp.save,
    async smtpTest(input: unknown) {
      const { recipient } = z.object({ recipient: mailbox }).strict().parse(input);
      await sendEmail(smtp, [recipient], 'Homora test', 'Homora test');
    },
    list: channels.list,
    save: channels.save,
    remove: channels.remove,
    test: delivery.test,
    publish(
      services: (Omit<Service, 'url'> & { url: string | null })[],
      states: Record<number, ServiceStatus>,
    ) {
      if (services.length === 0) return;
      const saved = (
        db.prepare('SELECT service_id,state FROM notification_states').all() as {
          service_id: number;
          state: string;
        }[]
      ).flatMap((r) => {
        try {
          const parsed = stateSchema.safeParse(JSON.parse(r.state) as unknown);
          return parsed.success ? [[r.service_id, parsed.data] as const] : [];
        } catch {
          // Unreadable saved state counts as "never notified"; the next transition rewrites it.
          return [];
        }
      });
      const limits = new Map(
        (
          db
            .prepare(
              'SELECT service_id,failure_threshold,recovery_threshold FROM service_monitor_settings',
            )
            .all() as {
            service_id: number;
            failure_threshold: number;
            recovery_threshold: number;
          }[]
        ).map((r) => [
          r.service_id,
          { failureThreshold: r.failure_threshold, recoveryThreshold: r.recovery_threshold },
        ]),
      );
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
