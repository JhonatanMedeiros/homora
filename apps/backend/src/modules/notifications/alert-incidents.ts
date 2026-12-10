import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { and, desc, eq, isNull, isNotNull, lt } from 'drizzle-orm';
import {
  serviceIncidents,
  measurementIncidents,
  monitors,
  dockerPushSources,
  alertIncidentAcknowledgements,
  alertMeasurementAcknowledgements,
  syncDatabase,
} from '@homora/db';
import { alertIncidentSchema, alertMeasurementIncidentSchema } from '@homora/contracts';

const rowSchema = z.object({
  id: z.number(),
  monitorId: z.number(),
  monitorName: z.string(),
  origin: z.enum(['automatic', 'manual']),
  startedAt: z.number(),
  endedAt: z.number().nullable(),
  actor: z.string().nullable(),
  acknowledgedAt: z.number().nullable(),
});
type Filter = 'all' | 'open' | 'acknowledged' | 'resolved';

export function createAlertIncidentReader(db: DatabaseSync) {
  return (state: Filter, limit: number, before?: number) => {
    const rows = syncDatabase(db)
      .select({
        id: serviceIncidents.id,
        monitorId: serviceIncidents.serviceId,
        monitorName: monitors.name,
        origin: serviceIncidents.origin,
        startedAt: serviceIncidents.startedAt,
        endedAt: serviceIncidents.endedAt,
        actor: alertIncidentAcknowledgements.actor,
        acknowledgedAt: alertIncidentAcknowledgements.acknowledgedAt,
      })
      .from(serviceIncidents)
      .innerJoin(monitors, eq(monitors.id, serviceIncidents.serviceId))
      .leftJoin(
        alertIncidentAcknowledgements,
        eq(alertIncidentAcknowledgements.incidentId, serviceIncidents.id),
      )
      .where(
        and(
          before === undefined ? undefined : lt(serviceIncidents.id, before),
          state === 'resolved'
            ? isNotNull(serviceIncidents.endedAt)
            : state === 'open'
              ? and(
                  isNull(serviceIncidents.endedAt),
                  isNull(alertIncidentAcknowledgements.incidentId),
                )
              : state === 'acknowledged'
                ? and(
                    isNull(serviceIncidents.endedAt),
                    isNotNull(alertIncidentAcknowledgements.incidentId),
                  )
                : undefined,
        ),
      )
      .orderBy(desc(serviceIncidents.id))
      .limit(limit + 1)
      .all();
    const items = rows.slice(0, limit).map((raw) => {
      const { actor, acknowledgedAt, ...incident } = rowSchema.parse(raw);
      return alertIncidentSchema.parse({
        ...incident,
        acknowledgement:
          actor === null || acknowledgedAt === null
            ? null
            : { incidentId: incident.id, actor, acknowledgedAt },
      });
    });
    return { items, nextBefore: rows.length > limit ? items.at(-1)!.id : null };
  };
}

export function createAlertMeasurementIncidentReader(db: DatabaseSync) {
  return (state: Filter, limit: number, before?: number) => {
    const rows = syncDatabase(db)
      .select({
        id: measurementIncidents.id,
        sourceId: measurementIncidents.sourceId,
        sourceName: dockerPushSources.name,
        startedAt: measurementIncidents.startedAt,
        endedAt: measurementIncidents.endedAt,
        failing: measurementIncidents.failing,
        measured: measurementIncidents.measured,
        actor: alertMeasurementAcknowledgements.actor,
        acknowledgedAt: alertMeasurementAcknowledgements.acknowledgedAt,
      })
      .from(measurementIncidents)
      .leftJoin(dockerPushSources, eq(dockerPushSources.id, measurementIncidents.sourceId))
      .leftJoin(
        alertMeasurementAcknowledgements,
        eq(alertMeasurementAcknowledgements.incidentId, measurementIncidents.id),
      )
      .where(
        and(
          before === undefined ? undefined : lt(measurementIncidents.id, before),
          state === 'resolved'
            ? isNotNull(measurementIncidents.endedAt)
            : state === 'open'
              ? and(
                  isNull(measurementIncidents.endedAt),
                  isNull(alertMeasurementAcknowledgements.incidentId),
                )
              : state === 'acknowledged'
                ? and(
                    isNull(measurementIncidents.endedAt),
                    isNotNull(alertMeasurementAcknowledgements.incidentId),
                  )
                : undefined,
        ),
      )
      .orderBy(desc(measurementIncidents.id))
      .limit(limit + 1)
      .all();
    const schema = z.object({
      id: z.number(),
      sourceId: z.string().nullable(),
      sourceName: z.string().nullable(),
      startedAt: z.number(),
      endedAt: z.number().nullable(),
      failing: z.number(),
      measured: z.number(),
      actor: z.string().nullable(),
      acknowledgedAt: z.number().nullable(),
    });
    const items = rows.slice(0, limit).map((raw) => {
      const { sourceId, actor, acknowledgedAt, ...incident } = schema.parse(raw);
      return alertMeasurementIncidentSchema.parse({
        ...incident,
        source: sourceId === null ? 'local' : 'remote',
        acknowledgement:
          actor === null || acknowledgedAt === null
            ? null
            : { incidentId: incident.id, actor, acknowledgedAt },
      });
    });
    return { items, nextBefore: rows.length > limit ? items.at(-1)!.id : null };
  };
}
