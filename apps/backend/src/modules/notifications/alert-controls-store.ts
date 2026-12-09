import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { and, desc, eq, gt, isNull, lte, lt, sql } from 'drizzle-orm';
import {
  alertIncidentAcknowledgements,
  alertMeasurementAcknowledgements,
  alertSilences,
  alertFollowUps,
  auditEvents,
  measurementIncidents,
  serviceIncidents,
  syncDatabase,
} from '@homora/db';
import {
  alertAcknowledgementSchema,
  alertSelectorSchema,
  alertSilenceInputSchema,
  alertSilenceSchema,
} from '@homora/contracts';
import { validateAlertSelectorReferences } from './alert-selector-references.js';
import { cancelIncidentFollowUps, cancelMeasurementFollowUps } from './alert-follow-up-cancel.js';
import {
  createAlertIncidentReader,
  createAlertMeasurementIncidentReader,
} from './alert-incidents.js';

type Writer = { actor: string; ipAddress: string };
const incidentRow = z.object({ endedAt: z.number().nullable() });
const silenceRow = z.object({
  id: z.number(),
  selector: z.string(),
  reason: z.string(),
  startsAt: z.number(),
  endsAt: z.number(),
  author: z.string(),
  cancelledAt: z.number().nullable(),
  cancelledBy: z.string().nullable(),
});

function audit(db: DatabaseSync, writer: Writer, action: string, detail: string, at: number) {
  syncDatabase(db)
    .insert(auditEvents)
    .values({
      actor: writer.actor,
      action,
      result: 'ok',
      createdAt: at,
      detail,
      ipAddress: writer.ipAddress.slice(0, 64),
    })
    .run();
}
function transaction<T>(db: DatabaseSync, write: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = write();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function acknowledgement(db: DatabaseSync, incidentId: number) {
  const raw = syncDatabase(db)
    .select()
    .from(alertIncidentAcknowledgements)
    .where(eq(alertIncidentAcknowledgements.incidentId, incidentId))
    .get();
  return raw ? alertAcknowledgementSchema.parse(raw) : null;
}
function acknowledge(db: DatabaseSync, incidentId: number, writer: Writer, now: number) {
  return transaction(db, () => {
    const raw = syncDatabase(db)
      .select({ endedAt: serviceIncidents.endedAt })
      .from(serviceIncidents)
      .where(eq(serviceIncidents.id, incidentId))
      .get();
    if (!raw) return { result: 'missing' as const };
    const incident = incidentRow.parse(raw);
    const existing = acknowledgement(db, incidentId);
    if (existing) return { result: 'ok' as const, acknowledgement: existing };
    if (incident.endedAt !== null) return { result: 'closed' as const };
    syncDatabase(db)
      .insert(alertIncidentAcknowledgements)
      .values({ incidentId, actor: writer.actor, acknowledgedAt: now })
      .run();
    cancelIncidentFollowUps(db, incidentId, now);
    audit(db, writer, 'alert-incident-acknowledge', String(incidentId), now);
    return { result: 'ok' as const, acknowledgement: acknowledgement(db, incidentId)! };
  });
}
function measurementAcknowledgement(db: DatabaseSync, incidentId: number) {
  const raw = syncDatabase(db)
    .select()
    .from(alertMeasurementAcknowledgements)
    .where(eq(alertMeasurementAcknowledgements.incidentId, incidentId))
    .get();
  return raw ? alertAcknowledgementSchema.parse(raw) : null;
}
function acknowledgeMeasurement(db: DatabaseSync, incidentId: number, writer: Writer, now: number) {
  return transaction(db, () => {
    const raw = syncDatabase(db)
      .select({ endedAt: measurementIncidents.endedAt })
      .from(measurementIncidents)
      .where(eq(measurementIncidents.id, incidentId))
      .get();
    if (!raw) return { result: 'missing' as const };
    const existing = measurementAcknowledgement(db, incidentId);
    if (existing) return { result: 'ok' as const, acknowledgement: existing };
    if (incidentRow.parse(raw).endedAt !== null) return { result: 'closed' as const };
    syncDatabase(db)
      .insert(alertMeasurementAcknowledgements)
      .values({ incidentId, actor: writer.actor, acknowledgedAt: now })
      .run();
    cancelMeasurementFollowUps(db, incidentId, now);
    audit(db, writer, 'alert-measurement-acknowledge', String(incidentId), now);
    return { result: 'ok' as const, acknowledgement: measurementAcknowledgement(db, incidentId)! };
  });
}
function parseSilence(raw: unknown) {
  const row = silenceRow.parse(raw);
  return alertSilenceSchema.parse({
    ...row,
    selector: alertSelectorSchema.parse(JSON.parse(row.selector) as unknown),
  });
}
function listSilences(db: DatabaseSync, limit: number, before?: number) {
  const rows = syncDatabase(db)
    .select()
    .from(alertSilences)
    .where(before === undefined ? undefined : lt(alertSilences.id, before))
    .orderBy(desc(alertSilences.id))
    .limit(limit + 1)
    .all();
  const items = rows.slice(0, limit).map((row) => parseSilence(row));
  return { items, nextBefore: rows.length > limit ? items.at(-1)!.id : null };
}
function activeSilences(db: DatabaseSync, now: number) {
  return syncDatabase(db)
    .select({
      id: alertSilences.id,
      selector: alertSilences.selector,
      endsAt: alertSilences.endsAt,
    })
    .from(alertSilences)
    .where(
      and(
        lte(alertSilences.startsAt, now),
        gt(alertSilences.endsAt, now),
        isNull(alertSilences.cancelledAt),
      ),
    )
    .orderBy(alertSilences.id)
    .all()
    .map((raw) => {
      const row = z.object({ id: z.number(), selector: z.string(), endsAt: z.number() }).parse(raw);
      return {
        id: row.id,
        endsAt: row.endsAt,
        selector: alertSelectorSchema.parse(JSON.parse(row.selector) as unknown),
      };
    });
}
function createSilence(db: DatabaseSync, value: unknown, writer: Writer, now: number) {
  const input = alertSilenceInputSchema.parse(value);
  return transaction(db, () => {
    validateAlertSelectorReferences(db, input.selector);
    const id = Number(
      syncDatabase(db)
        .insert(alertSilences)
        .values({
          selector: JSON.stringify(input.selector),
          reason: input.reason,
          startsAt: now,
          endsAt: now + input.durationMs,
          author: writer.actor,
        })
        .run().lastInsertRowid,
    );
    audit(db, writer, 'alert-silence-create', String(id), now);
    return alertSilenceSchema.parse({
      id,
      selector: input.selector,
      reason: input.reason,
      startsAt: now,
      endsAt: now + input.durationMs,
      author: writer.actor,
      cancelledAt: null,
      cancelledBy: null,
    });
  });
}
function cancelSilence(db: DatabaseSync, id: number, writer: Writer, now: number) {
  return transaction(db, () => {
    const row = syncDatabase(db)
      .select({ cancelledAt: alertSilences.cancelledAt })
      .from(alertSilences)
      .where(eq(alertSilences.id, id))
      .get();
    if (!row) return false;
    if (row.cancelledAt === null) {
      syncDatabase(db)
        .update(alertSilences)
        .set({ cancelledAt: now, cancelledBy: writer.actor })
        .where(eq(alertSilences.id, id))
        .run();
      syncDatabase(db)
        .update(alertFollowUps)
        .set({ nextAttemptAt: sql`min(${alertFollowUps.nextAttemptAt}, ${now})` })
        .where(and(eq(alertFollowUps.state, 'pending'), lte(alertFollowUps.deadlineAt, now)))
        .run();
      audit(db, writer, 'alert-silence-cancel', String(id), now);
    }
    return true;
  });
}

export function createAlertControlsStore(db: DatabaseSync) {
  return {
    listIncidents: createAlertIncidentReader(db),
    listMeasurementIncidents: createAlertMeasurementIncidentReader(db),
    incidentExists: (id: number) =>
      Boolean(
        syncDatabase(db)
          .select({ id: serviceIncidents.id })
          .from(serviceIncidents)
          .where(eq(serviceIncidents.id, id))
          .get(),
      ),
    acknowledgement: (id: number) => acknowledgement(db, id),
    acknowledge: (id: number, writer: Writer, now: number) => acknowledge(db, id, writer, now),
    measurementAcknowledgement: (id: number) => measurementAcknowledgement(db, id),
    measurementExists: (id: number) =>
      Boolean(
        syncDatabase(db)
          .select({ id: measurementIncidents.id })
          .from(measurementIncidents)
          .where(eq(measurementIncidents.id, id))
          .get(),
      ),
    acknowledgeMeasurement: (id: number, writer: Writer, now: number) =>
      acknowledgeMeasurement(db, id, writer, now),
    listSilences: () => listSilences(db, 1000).items,
    silenceHistory: (limit: number, before?: number) => listSilences(db, limit, before),
    activeSilences: (now: number) => activeSilences(db, now),
    createSilence: (value: unknown, writer: Writer, now: number) =>
      createSilence(db, value, writer, now),
    cancelSilence: (id: number, writer: Writer, now: number) => cancelSilence(db, id, writer, now),
  };
}
