import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { alertSourceEvents, syncDatabase } from '@homora/db';
import type { NotificationEvent } from './notification-transitions.js';

/** Returns false when this stable producer transition was already committed. */
export function recordAlertSource(
  db: DatabaseSync,
  event: NotificationEvent,
  now: number,
): boolean {
  const agent = 'agent' in event ? event.agent : undefined;
  const measurement = 'measurement' in event ? event.measurement : undefined;
  const producer = 'producer' in event ? event.producer : undefined;
  const identity = producer
    ? ['producer', producer.name, producer.sourceId, producer.sequence]
    : event.event === 'reported' || event.event === 'reported-resolved'
      ? event.incidentId === undefined
        ? null
        : ['manual', event.incidentId, event.event]
      : agent || measurement
        ? (agent?.incidentId ?? measurement?.incidentId) === undefined
          ? null
          : ['measurement', agent?.incidentId ?? measurement?.incidentId, event.event]
        : ['monitor', event.service.id, event.event, event.at];
  if (!identity) return true;
  const key = createHash('sha256').update(JSON.stringify(identity)).digest('hex');
  return (
    syncDatabase(db)
      .insert(alertSourceEvents)
      .values({ sourceKey: key, observedAt: now })
      .onConflictDoNothing()
      .run().changes > 0
  );
}
