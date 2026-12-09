import type { DatabaseSync } from 'node:sqlite';
import {
  and,
  desc,
  eq,
  exists,
  gt,
  inArray,
  isNotNull,
  isNull,
  notExists,
  or,
  sql,
} from 'drizzle-orm';
import type { SQLWrapper } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import {
  alertDecisions,
  alertDeliveryJobs,
  alertFollowUps,
  alertIncidentAcknowledgements,
  alertMeasurementAcknowledgements,
  measurementIncidents,
  serviceIncidents,
  syncDatabase,
} from '@homora/db';

/** The caller owns the incident transition transaction. */
export function cancelIncidentFollowUps(db: DatabaseSync, incidentId: number, now: number) {
  const database = syncDatabase(db);
  const later = alias(alertDecisions, 'later');
  const laterDecision = database
    .select({ id: later.id })
    .from(later)
    .where(
      and(
        eq(later.monitorId, alertDecisions.monitorId),
        gt(later.id, alertDecisions.id),
        eq(later.eventType, alertDecisions.eventType),
      ),
    );
  const opening = database
    .select({ id: alertDecisions.id })
    .from(alertDecisions)
    .innerJoin(
      serviceIncidents,
      and(
        eq(serviceIncidents.id, incidentId),
        eq(serviceIncidents.serviceId, alertDecisions.monitorId),
      ),
    )
    .where(
      and(
        sql`${alertDecisions.eventType} = CASE WHEN ${serviceIncidents.origin} = 'manual' THEN 'reported' ELSE 'down' END`,
        sql`${alertDecisions.createdAt} >= ${serviceIncidents.startedAt}`,
        notExists(laterDecision),
      ),
    )
    .orderBy(desc(alertDecisions.id))
    .limit(1);
  database
    .update(alertFollowUps)
    .set({ incidentId })
    .where(and(isNull(alertFollowUps.incidentId), eq(alertFollowUps.decisionId, opening)))
    .run();
  database
    .update(alertFollowUps)
    .set({ state: 'cancelled', reason: 'Incident closed or acknowledged' })
    .where(
      and(
        eq(alertFollowUps.incidentId, incidentId),
        inArray(alertFollowUps.state, ['pending', 'queued']),
      ),
    )
    .run();
  cancelJobs(
    database,
    now,
    database
      .select({ id: alertFollowUps.id })
      .from(alertFollowUps)
      .where(and(eq(alertFollowUps.incidentId, incidentId), eq(alertFollowUps.state, 'cancelled'))),
  );
}

export function cancelMeasurementFollowUps(db: DatabaseSync, incidentId: number, now: number) {
  const database = syncDatabase(db);
  database
    .update(alertFollowUps)
    .set({ state: 'cancelled', reason: 'Incident closed or acknowledged' })
    .where(
      and(
        eq(alertFollowUps.measurementIncidentId, incidentId),
        inArray(alertFollowUps.state, ['pending', 'queued']),
      ),
    )
    .run();
  cancelJobs(
    database,
    now,
    database
      .select({ id: alertFollowUps.id })
      .from(alertFollowUps)
      .where(
        and(
          eq(alertFollowUps.measurementIncidentId, incidentId),
          eq(alertFollowUps.state, 'cancelled'),
        ),
      ),
  );
}

function cancelJobs(database: ReturnType<typeof syncDatabase>, now: number, followUps: SQLWrapper) {
  database
    .update(alertDeliveryJobs)
    .set({ state: 'cancelled', finishedAt: now, lastError: 'Incident closed or acknowledged' })
    .where(
      and(eq(alertDeliveryJobs.state, 'pending'), inArray(alertDeliveryJobs.followUpId, followUps)),
    )
    .run();
}

export function refreshFollowUpOutcomes(db: DatabaseSync, now: number) {
  const database = syncDatabase(db);
  for (const [jobState, state, reason] of [
    ['uncertain', 'uncertain', 'Delivery outcome unknown'],
    ['failed', 'failed', 'Delivery expired'],
  ] as const) {
    const jobs = database
      .select({ id: alertDeliveryJobs.followUpId })
      .from(alertDeliveryJobs)
      .where(and(eq(alertDeliveryJobs.state, jobState), isNotNull(alertDeliveryJobs.followUpId)));
    database
      .update(alertFollowUps)
      .set({ state, reason })
      .where(and(eq(alertFollowUps.state, 'queued'), inArray(alertFollowUps.id, jobs)))
      .run();
  }
  const closedService = database
    .select({ id: serviceIncidents.id })
    .from(serviceIncidents)
    .where(
      and(eq(serviceIncidents.id, alertFollowUps.incidentId), isNotNull(serviceIncidents.endedAt)),
    );
  const acknowledgedService = database
    .select({ id: alertIncidentAcknowledgements.incidentId })
    .from(alertIncidentAcknowledgements)
    .where(eq(alertIncidentAcknowledgements.incidentId, alertFollowUps.incidentId));
  database
    .update(alertFollowUps)
    .set({ state: 'cancelled', reason: 'Incident closed or acknowledged' })
    .where(
      and(
        eq(alertFollowUps.state, 'queued'),
        isNotNull(alertFollowUps.incidentId),
        or(exists(closedService), exists(acknowledgedService)),
      ),
    )
    .run();
  const openMeasurement = database
    .select({ id: measurementIncidents.id })
    .from(measurementIncidents)
    .where(
      and(
        eq(measurementIncidents.id, alertFollowUps.measurementIncidentId),
        isNull(measurementIncidents.endedAt),
      ),
    );
  const acknowledgedMeasurement = database
    .select({ id: alertMeasurementAcknowledgements.incidentId })
    .from(alertMeasurementAcknowledgements)
    .where(eq(alertMeasurementAcknowledgements.incidentId, alertFollowUps.measurementIncidentId));
  database
    .update(alertFollowUps)
    .set({ state: 'cancelled', reason: 'Incident closed or acknowledged' })
    .where(
      and(
        eq(alertFollowUps.state, 'queued'),
        isNotNull(alertFollowUps.measurementIncidentId),
        or(notExists(openMeasurement), exists(acknowledgedMeasurement)),
      ),
    )
    .run();
  cancelJobs(
    database,
    now,
    database
      .select({ id: alertFollowUps.id })
      .from(alertFollowUps)
      .where(eq(alertFollowUps.state, 'cancelled')),
  );
}
