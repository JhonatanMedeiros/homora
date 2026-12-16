import type { DatabaseSync } from 'node:sqlite';
import { and, desc, eq, isNotNull, type SQL } from 'drizzle-orm';
import { monitors, serviceIncidents, services, syncDatabase } from '@homora/db';
import type { IncidentOrigin } from '@homora/shared';

/** What was recorded about one incident: no updates, no checks and no address. */
export type IncidentFacts = {
  incidentId: number;
  monitorId: number;
  monitorName: string;
  hasService: boolean;
  origin: IncidentOrigin;
  startedAt: number;
  endedAt: number | null;
  reason: string;
  httpStatus: number | null;
};

const query = (db: DatabaseSync) =>
  syncDatabase(db)
    .select({
      incidentId: serviceIncidents.id,
      monitorId: serviceIncidents.serviceId,
      monitorName: monitors.name,
      cardId: services.id,
      origin: serviceIncidents.origin,
      startedAt: serviceIncidents.startedAt,
      endedAt: serviceIncidents.endedAt,
      reason: serviceIncidents.reason,
      httpStatus: serviceIncidents.httpStatus,
    })
    .from(serviceIncidents)
    .innerJoin(monitors, eq(monitors.id, serviceIncidents.serviceId))
    .leftJoin(services, eq(services.id, monitors.id));

const toFacts = ({
  cardId,
  origin,
  ...row
}: ReturnType<ReturnType<typeof query>['all']>[number]): IncidentFacts => ({
  ...row,
  hasService: cardId !== null,
  origin: origin === 'manual' ? 'manual' : 'automatic',
});

export function readIncidentFacts(db: DatabaseSync, incidentId: number): IncidentFacts | null {
  const row = query(db).where(eq(serviceIncidents.id, incidentId)).get();
  return row ? toFacts(row) : null;
}

/** Newest recoveries first, narrowed by `where`. */
export function readResolvedIncidents(
  db: DatabaseSync,
  { where, limit }: { where?: SQL; limit: number },
): IncidentFacts[] {
  return query(db)
    .where(and(isNotNull(serviceIncidents.endedAt), where))
    .orderBy(desc(serviceIncidents.endedAt), desc(serviceIncidents.id))
    .limit(limit)
    .all()
    .map((row) => toFacts(row));
}
