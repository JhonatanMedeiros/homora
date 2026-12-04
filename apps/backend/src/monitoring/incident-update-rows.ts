import type { DatabaseSync } from 'node:sqlite';
import {
  INCIDENT_MESSAGE_MAX,
  INCIDENT_PHASES,
  type Incident,
  type IncidentPhase,
  type IncidentUpdate,
} from '@homora/shared';
import { z } from 'zod';

export class IncidentUpdateError extends Error {
  readonly code:
    | 'service-not-found'
    | 'incident-not-found'
    | 'update-not-found'
    | 'manual-incident-open'
    | 'report-cannot-resolve'
    | 'too-many-updates'
    | 'update-not-deletable';
  constructor(
    code:
      | 'service-not-found'
      | 'incident-not-found'
      | 'update-not-found'
      | 'manual-incident-open'
      | 'report-cannot-resolve'
      | 'too-many-updates'
      | 'update-not-deletable',
  ) {
    super(code);
    this.code = code;
  }
}

/** Who wrote or approved a change, in the audit actor form. */
export type IncidentAuthor = `user:${string}` | `agent:${string}`;
/** Called inside the write's transaction, so the audit entry commits or rolls back with it. */
export type IncidentAudit = (entry: { action: string; detail: string }) => void;
export type UpdateInput = { phase: IncidentPhase; message: string; isPublic: boolean };

/**
 * Plain text written by a person: line breaks and tabs are the only control characters kept, and
 * nothing renders it as markup.
 */
export const incidentMessageSchema = z
  .string()
  .transform((value) => value.replaceAll(/\r\n?/gu, '\n').trim())
  .pipe(
    z
      .string()
      .min(1)
      .max(INCIDENT_MESSAGE_MAX)
      // oxlint-disable-next-line no-control-regex -- refusing control characters is the point
      .refine((value) => !/[\u0000-\u0008\u000B-\u001F\u007F]/u.test(value)),
  );

const id = z.number().int().positive().safe();
const time = z.number().int().nonnegative().safe();
const incidentRow = z
  .object({
    id,
    serviceId: id,
    startedAt: time,
    endedAt: time.nullable(),
    reason: z.string(),
    httpStatus: z.number().int().nullable(),
    failedChecks: z.number().int().nonnegative(),
    origin: z.enum(['automatic', 'manual']),
  })
  .strict();
const updateRow = z
  .object({
    id,
    incidentId: id,
    phase: z.enum(INCIDENT_PHASES),
    message: z.string(),
    isPublic: z.union([z.literal(0), z.literal(1)]),
    author: z.string(),
    createdAt: time,
    editedAt: time.nullable(),
    userName: z.string().nullable(),
    agentName: z.string().nullable(),
  })
  .strict();
const idRow = z.object({ id: id.nullable() }).strict();
const countRow = z.object({ n: z.number().int().nonnegative() }).strict();
const monitorRow = z
  .object({ id, name: z.string(), category: z.string(), url: z.string().nullable() })
  .strict();
type UpdateRow = z.infer<typeof updateRow>;

const INCIDENT_COLUMNS =
  'id,service_id AS serviceId,started_at AS startedAt,ended_at AS endedAt,reason,http_status AS httpStatus,failed_checks AS failedChecks,origin';
const UPDATE_SELECT = `SELECT u.id,u.incident_id AS incidentId,u.phase,u.message,u.is_public AS isPublic,
  u.author,u.created_at AS createdAt,u.edited_at AS editedAt,usr.name AS userName,a.name AS agentName
  FROM incident_updates u
  LEFT JOIN "user" usr ON u.author = 'user:' || usr.id
  LEFT JOIN agent_identities a ON u.author = 'agent:' || a.id`;

export function findIncident(db: DatabaseSync, serviceId: number, incidentId: number) {
  const row = db
    .prepare(`SELECT ${INCIDENT_COLUMNS} FROM service_incidents WHERE service_id=? AND id=?`)
    .get(serviceId, incidentId);
  return row ? incidentRow.parse(row) : null;
}

/** The report of a manual incident and the `resolved` update that closed it stay. */
function protectedIds(db: DatabaseSync, incident: Incident): Set<number> {
  if (incident.origin !== 'manual') return new Set();
  const first = (sql: string) => idRow.parse(db.prepare(sql).get(incident.id)).id;
  const ids = [first('SELECT MIN(id) AS id FROM incident_updates WHERE incident_id=?')];
  // Only a `resolved` update closes a manual incident, so the first one is the one that did.
  if (incident.endedAt !== null)
    ids.push(
      first("SELECT MIN(id) AS id FROM incident_updates WHERE incident_id=? AND phase='resolved'"),
    );
  return new Set(ids.filter((value) => value !== null));
}

const toUpdate = (row: UpdateRow, locked: Set<number>): IncidentUpdate => ({
  id: row.id,
  incidentId: row.incidentId,
  phase: row.phase,
  message: row.message,
  isPublic: row.isPublic === 1,
  author: row.author.startsWith('agent:')
    ? { kind: 'agent', name: row.agentName }
    : { kind: 'user', name: row.userName },
  createdAt: row.createdAt,
  editedAt: row.editedAt,
  deletable: !locked.has(row.id),
});

export function readUpdate(db: DatabaseSync, incident: Incident, updateId: number) {
  const row = db
    .prepare(`${UPDATE_SELECT} WHERE u.id=? AND u.incident_id=?`)
    .get(updateId, incident.id);
  return row ? toUpdate(updateRow.parse(row), protectedIds(db, incident)) : null;
}

/** Oldest first. */
export function listUpdates(db: DatabaseSync, incident: Incident): IncidentUpdate[] {
  const locked = protectedIds(db, incident);
  return db
    .prepare(`${UPDATE_SELECT} WHERE u.incident_id=? ORDER BY u.created_at,u.id`)
    .all(incident.id)
    .map((row) => toUpdate(updateRow.parse(row), locked));
}

export const countUpdates = (db: DatabaseSync, incidentId: number) =>
  countRow.parse(
    db.prepare('SELECT COUNT(*) AS n FROM incident_updates WHERE incident_id=?').get(incidentId),
  ).n;

export function insertUpdate(
  db: DatabaseSync,
  incidentId: number,
  input: UpdateInput,
  author: IncidentAuthor,
  at: number,
) {
  return Number(
    db
      .prepare(
        'INSERT INTO incident_updates(incident_id,phase,message,is_public,author,created_at) VALUES(?,?,?,?,?,?)',
      )
      .run(incidentId, input.phase, input.message, input.isPublic ? 1 : 0, author, at)
      .lastInsertRowid,
  );
}

/** Name, group and card address of a monitor, for the notification of a reported incident. */
export function monitorOf(db: DatabaseSync, serviceId: number) {
  const row = db
    .prepare(
      "SELECT m.id,m.name,COALESCE(s.category,'') AS category,s.url FROM monitors m LEFT JOIN services s ON s.id=m.id WHERE m.id=?",
    )
    .get(serviceId);
  return row ? monitorRow.parse(row) : null;
}

/** An approved agent proposal writes inside the review's transaction, so nest with a savepoint. */
export function inTransaction<T>(db: DatabaseSync, work: () => T): T {
  const nested = db.isTransaction;
  db.exec(nested ? 'SAVEPOINT incident_update' : 'BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec(nested ? 'RELEASE incident_update' : 'COMMIT');
    return result;
  } catch (error) {
    db.exec(nested ? 'ROLLBACK TO incident_update; RELEASE incident_update' : 'ROLLBACK');
    throw error;
  }
}
