/**
 * The incidents and measurement failures that touch a stretch of time, for readers that put them
 * beside other history. They are read where the monitor keeps them, never copied.
 */
import type { DatabaseSync } from 'node:sqlite';
import { and, desc, eq, gte, inArray, isNull, lte, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import {
  heartbeats,
  measurementIncidents,
  monitors,
  serviceIncidents,
  services,
  syncDatabase,
} from '@homora/db';
import type { Incident } from '@homora/shared';

const HELD = "(IFNULL(json_extract(observation,'$.reason'),'')='connectivity-lost')";
const whole = z.number().int().nonnegative();
const tallyRows = z.array(
  z.object({
    monitorId: whole,
    failed: whole,
    answered: whole,
    held: whole,
    firstHeld: whole.nullable(),
    lastFailed: whole.nullable(),
    lastAnswered: whole.nullable(),
  }),
);
const heldRow = z.object({ since: whole.nullable() });
const monitorRows = z.array(z.object({ monitorId: whole }));

export type WindowedIncident = {
  incident: Incident;
  name: string;
  hasService: boolean;
  isHeartbeat: boolean;
};

/** Newest first by start. Null `monitorIds` means every monitor, and no `origin` both kinds. */
export function incidentsBetween(
  db: DatabaseSync,
  from: number,
  to: number,
  monitorIds: number[] | null,
  limit: number,
  origin?: Incident['origin'],
): WindowedIncident[] {
  return syncDatabase(db)
    .select({
      row: serviceIncidents,
      name: monitors.name,
      service: services.id,
      heartbeat: heartbeats.monitorId,
    })
    .from(serviceIncidents)
    .innerJoin(monitors, eq(monitors.id, serviceIncidents.serviceId))
    .leftJoin(services, eq(services.id, serviceIncidents.serviceId))
    .leftJoin(heartbeats, eq(heartbeats.monitorId, serviceIncidents.serviceId))
    .where(
      and(
        lte(serviceIncidents.startedAt, to),
        or(isNull(serviceIncidents.endedAt), gte(serviceIncidents.endedAt, from)),
        monitorIds === null ? undefined : inArray(serviceIncidents.serviceId, monitorIds),
        // Filtered before the limit, so the other kind never takes its places.
        origin === undefined ? undefined : eq(serviceIncidents.origin, origin),
      ),
    )
    .orderBy(desc(serviceIncidents.startedAt), desc(serviceIncidents.id))
    .limit(limit)
    .all()
    .map(({ row, name, service, heartbeat }) => ({
      incident: { ...row, origin: row.origin === 'manual' ? 'manual' : 'automatic' },
      name,
      hasService: service !== null,
      isHeartbeat: heartbeat !== null,
    }));
}

/** Whether the stored list names one of these monitors. Text of any other shape names none. */
const namesOneOf = (monitorIds: number[]) =>
  sql`EXISTS (SELECT 1 FROM json_each(
    CASE WHEN json_valid(${measurementIncidents.monitors}) THEN ${measurementIncidents.monitors} ELSE '[]' END
  ) AS failed WHERE ${inArray(
    sql`CASE WHEN failed.type = 'object' THEN json_extract(failed.value, '$.id') END`,
    monitorIds,
  )})`;

/** Periods in which checks could not tell a failed service from a failed measurer. */
export function measurementFailuresBetween(
  db: DatabaseSync,
  from: number,
  to: number,
  monitorIds: number[] | null,
  limit: number,
) {
  return syncDatabase(db)
    .select()
    .from(measurementIncidents)
    .where(
      and(
        lte(measurementIncidents.startedAt, to),
        or(isNull(measurementIncidents.endedAt), gte(measurementIncidents.endedAt, from)),
        monitorIds === null ? undefined : namesOneOf(monitorIds),
      ),
    )
    .orderBy(desc(measurementIncidents.startedAt), desc(measurementIncidents.id))
    .limit(limit)
    .all()
    .map((row) => ({
      id: row.id,
      startedAt: row.startedAt,
      endedAt: row.endedAt,
      reason: row.reason,
      failing: row.failing,
      measured: row.measured,
      remote: row.sourceId !== null,
    }));
}

/** How the checks of one monitor went in a stretch of time. */
export type CheckTally = {
  failed: number;
  answered: number;
  held: number;
  firstHeld: number | null;
  lastFailed: number | null;
  lastAnswered: number | null;
};

const idList = (monitorIds: readonly number[]) => JSON.stringify(monitorIds);

/** Only monitors with a check in the stretch are in the answer. */
export function checksBetween(
  db: DatabaseSync,
  monitorIds: readonly number[],
  from: number,
  to: number,
): Map<number, CheckTally> {
  if (monitorIds.length === 0) return new Map();
  const rows = tallyRows.parse(
    db
      .prepare(
        `SELECT service_id AS monitorId,
           SUM(status='unavailable') AS failed, SUM(status='available') AS answered,
           SUM(${HELD}) AS held, MIN(CASE WHEN ${HELD} THEN observed_at END) AS firstHeld,
           MAX(CASE WHEN status='unavailable' THEN observed_at END) AS lastFailed,
           MAX(CASE WHEN status='available' THEN observed_at END) AS lastAnswered
         FROM service_observation_history
         WHERE service_id IN (SELECT value FROM json_each(?)) AND observed_at BETWEEN ? AND ?
         GROUP BY service_id`,
      )
      .all(idList(monitorIds), from, to),
  );
  return new Map(rows.map(({ monitorId, ...tally }) => [monitorId, tally]));
}

/**
 * Since when the latest checks of a monitor have been held because Homora had lost its own
 * connectivity (ADR 0059). No incident records that, so it is read from the checks themselves.
 */
export function heldSince(db: DatabaseSync, monitorId: number): number | null {
  return heldRow.parse(
    db
      .prepare(
        `SELECT MIN(observed_at) AS since FROM service_observation_history
         WHERE service_id=? AND observed_at > COALESCE((
           SELECT MAX(observed_at) FROM service_observation_history
           WHERE service_id=? AND NOT ${HELD}), -1)`,
      )
      .get(monitorId, monitorId),
  ).since;
}

/** Monitors whose latest reading is a held one, which no open incident shows. */
export function heldMonitors(db: DatabaseSync): number[] {
  return monitorRows
    .parse(
      db
        .prepare(
          `SELECT service_id AS monitorId FROM service_observations
           WHERE IFNULL(json_extract(CASE WHEN json_valid(observation) THEN observation END,
             '$.reason'),'')='connectivity-lost'`,
        )
        .all(),
    )
    .map((row) => row.monitorId);
}
