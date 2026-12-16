import type { DatabaseSync } from 'node:sqlite';
import { and, eq, isNull } from 'drizzle-orm';
import { heartbeatEpisodes, serviceIncidents, syncDatabase } from '@homora/db';
import type { HeartbeatCondition } from '../heartbeat-scheduling/index.js';
import type { IncidentTransition } from '../incidents/index.js';

const reasonOf = (condition: HeartbeatCondition): string =>
  condition.kind === 'missed'
    ? 'heartbeat-missed'
    : condition.kind === 'runtime'
      ? 'heartbeat-runtime'
      : 'heartbeat-failed';

/** Called in the same transaction as the change in conditions. */
export function reconcileHeartbeatIncident(
  db: DatabaseSync,
  monitorId: number,
  conditions: readonly HeartbeatCondition[],
  at: number,
): IncidentTransition | null {
  const orm = syncDatabase(db);
  const episode = orm
    .select()
    .from(heartbeatEpisodes)
    .where(and(eq(heartbeatEpisodes.monitorId, monitorId), isNull(heartbeatEpisodes.endedAt)))
    .get();
  if (conditions.length > 0 && !episode) {
    return openHeartbeatIncident(db, monitorId, conditions, at);
  }

  if (!episode || conditions.length > 0) return null;
  orm
    .update(heartbeatEpisodes)
    .set({ endedAt: at })
    .where(eq(heartbeatEpisodes.id, episode.id))
    .run();
  if (episode.manuallyResolvedAt !== null) return null;
  const incident = orm
    .update(serviceIncidents)
    .set({ endedAt: at })
    .where(and(eq(serviceIncidents.id, episode.incidentId), isNull(serviceIncidents.endedAt)))
    .returning()
    .get();
  if (!incident) throw new Error('Heartbeat episode has no open incident');
  return {
    incidentId: incident.id,
    serviceId: monitorId,
    kind: 'up',
    confirmedAt: at,
    startedAt: incident.startedAt,
    endedAt: at,
    reason: incident.reason,
    httpStatus: null,
  };
}

function openHeartbeatIncident(
  db: DatabaseSync,
  monitorId: number,
  conditions: readonly HeartbeatCondition[],
  at: number,
): IncidentTransition {
  const orm = syncDatabase(db);
  const first = conditions.reduce((earliest, item) =>
    item.startedAt < earliest.startedAt ? item : earliest,
  );
  const reason = reasonOf(first);
  const incident = orm
    .insert(serviceIncidents)
    .values({
      serviceId: monitorId,
      startedAt: first.startedAt,
      reason,
      httpStatus: null,
      failedChecks: 1,
    })
    .returning()
    .get();
  orm
    .insert(heartbeatEpisodes)
    .values({ monitorId, incidentId: incident.id, startedAt: first.startedAt })
    .run();
  return {
    incidentId: incident.id,
    serviceId: monitorId,
    kind: 'down',
    confirmedAt: at,
    startedAt: first.startedAt,
    endedAt: null,
    reason,
    httpStatus: null,
  };
}

/** Closing the incident by hand does not clear conditions or manufacture a recovery. */
export function resolveHeartbeatIncident(
  db: DatabaseSync,
  monitorId: number,
  actor: string,
  at: number,
): boolean {
  const orm = syncDatabase(db);
  const episode = orm
    .select()
    .from(heartbeatEpisodes)
    .where(
      and(
        eq(heartbeatEpisodes.monitorId, monitorId),
        isNull(heartbeatEpisodes.endedAt),
        isNull(heartbeatEpisodes.manuallyResolvedAt),
      ),
    )
    .get();
  if (!episode) return false;
  const incident = orm
    .update(serviceIncidents)
    .set({ endedAt: at })
    .where(and(eq(serviceIncidents.id, episode.incidentId), isNull(serviceIncidents.endedAt)))
    .returning()
    .get();
  if (!incident) throw new Error('Heartbeat episode has no open incident');
  orm
    .update(heartbeatEpisodes)
    .set({ manuallyResolvedAt: at, manuallyResolvedBy: actor })
    .where(eq(heartbeatEpisodes.id, episode.id))
    .run();
  return true;
}
