import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { and, eq, isNull } from 'drizzle-orm';
import {
  capacityDeliveries,
  capacityIncidents,
  capacitySeries,
  capacityTransitions,
  inboxNotifications,
  notificationChannels,
  syncDatabase,
} from '@homora/db';
import { createInbox } from '../notifications/index.js';
import type { CapacityPolicy, CapacityState } from './thresholds.js';

type Db = ReturnType<typeof syncDatabase>;
type Point = { observedAt: number; used: number; total: number };
function updateIncident(
  db: Db,
  seriesId: string,
  revision: number,
  previous: CapacityState,
  next: CapacityState,
  point: Point,
) {
  let incident = db
    .select()
    .from(capacityIncidents)
    .where(and(eq(capacityIncidents.seriesId, seriesId), isNull(capacityIncidents.endedAt)))
    .get();
  if (previous.severity === 'normal' && next.severity !== 'normal') {
    incident = db
      .insert(capacityIncidents)
      .values({
        id: randomUUID(),
        seriesId,
        ruleRevision: revision,
        severity: next.severity,
        startedAt: next.lastAt!,
      })
      .returning()
      .get();
  } else if (incident && next.severity === 'normal') {
    db.update(capacityIncidents)
      .set({ endedAt: point.observedAt, disposition: 'recovered' })
      .where(eq(capacityIncidents.id, incident.id))
      .run();
  } else if (incident) {
    db.update(capacityIncidents)
      .set({ severity: next.severity })
      .where(eq(capacityIncidents.id, incident.id))
      .run();
  }
  if (!incident) throw new Error('Capacity incident state is inconsistent');
  return incident;
}

function enqueueDelivery(db: Db, transitionId: string, observedAt: number) {
  const channels = db
    .select({ id: notificationChannels.id })
    .from(notificationChannels)
    .where(eq(notificationChannels.enabled, true))
    .all();
  if (channels.length > 0)
    db.insert(capacityDeliveries)
      .values(
        channels.map((channel) => ({
          transitionId,
          channelId: channel.id,
          nextAttemptAt: observedAt,
        })),
      )
      .run();
}

export function recordCapacityTransition(
  sqlite: DatabaseSync,
  seriesId: string,
  revision: number,
  previous: CapacityState,
  next: CapacityState,
  point: { observedAt: number; used: number; total: number },
  policy: CapacityPolicy,
) {
  const db = syncDatabase(sqlite);
  const incident = updateIncident(db, seriesId, revision, previous, next, point);
  const id = randomUUID();
  const threshold =
    next.severity === 'critical'
      ? policy.critical
      : next.severity === 'attention' && previous.severity === 'normal'
        ? policy.attention
        : previous.severity === 'critical'
          ? policy.criticalRecovery
          : policy.attentionRecovery;
  db.insert(capacityTransitions)
    .values({
      id,
      incidentId: incident.id,
      severity: next.severity,
      previousSeverity: previous.severity,
      observedAt: point.observedAt,
      value: (point.used / point.total) * 100,
      threshold,
    })
    .run();
  const series = db.select().from(capacitySeries).where(eq(capacitySeries.id, seriesId)).get();
  if (!series) throw new Error('Capacity series missing');
  db.insert(inboxNotifications)
    .values({
      kind: `capacity-${next.severity}`,
      serviceName: series.resourceName,
      confirmedAt: point.observedAt,
      startedAt: incident.startedAt,
      endedAt: next.severity === 'normal' ? point.observedAt : null,
      reason: series.metric,
    })
    .run();
  createInbox(sqlite).prune(point.observedAt);
  enqueueDelivery(db, id, point.observedAt);
}
