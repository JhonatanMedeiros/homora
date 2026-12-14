import type { DatabaseSync } from 'node:sqlite';
import { and, desc, eq, gte, lt, max, notExists, or, type SQL } from 'drizzle-orm';
import type { Resolution, ResolutionFields, ResolutionQuery } from '@homora/contracts';
import {
  knowledgeMonitors,
  knowledgeResolutionDependencies,
  knowledgeResolutions,
  monitors,
  serviceIncidents,
  syncDatabase,
} from '@homora/db';
import { failureClass } from '@homora/shared';
import { readIncidentFacts, readResolvedIncidents } from '../monitoring/index.js';
import { authorOf } from './authors.js';
import { incidentContext } from './context.js';
import { atomically } from './database.js';
import { KnowledgeError } from './errors.js';
import { knownMonitorUid, liveMonitor, monitorUid } from './identity.js';
import { contains, refuseCredentials } from './input.js';

const PAGE = 20;
const DAY = 86_400_000;
const table = knowledgeResolutions;

export type ResolutionRow = typeof knowledgeResolutions.$inferSelect;

export function toResolution(db: DatabaseSync, row: ResolutionRow): Resolution {
  const live = liveMonitor(db, row.monitorUid);
  return {
    id: row.id,
    incidentId: row.incidentId,
    monitor: { uid: row.monitorUid, id: live?.id ?? null, name: live?.name ?? row.monitorName },
    origin: row.origin === 'manual' ? 'manual' : 'automatic',
    startedAt: row.startedAt,
    endedAt: row.endedAt,
    reason: row.reason,
    httpStatus: row.httpStatus,
    cause: row.cause as Resolution['cause'],
    diagnosis: row.diagnosis,
    solution: row.solution,
    prevention: row.prevention,
    author: authorOf(db, row.author),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    version: row.version,
  };
}

const readRow = (db: DatabaseSync, where: SQL) =>
  syncDatabase(db).select().from(table).where(where).get();

function get(db: DatabaseSync, id: number): Resolution {
  const row = readRow(db, eq(table.id, id));
  if (!row) throw new KnowledgeError('knowledge-not-found');
  return toResolution(db, row);
}

function create(
  db: DatabaseSync,
  input: ResolutionFields & { incidentId: number },
  author: string,
  now: number,
): Resolution {
  refuseCredentials(input.solution, input.diagnosis, input.prevention);
  return atomically(db, () => {
    const incident = readIncidentFacts(db, input.incidentId);
    if (!incident) throw new KnowledgeError('incident-not-found');
    if (incident.endedAt === null) throw new KnowledgeError('incident-not-resolved');
    if (readRow(db, eq(table.incidentId, incident.incidentId)))
      throw new KnowledgeError('resolution-exists');
    const context = incidentContext(db, incident.incidentId);
    const store = syncDatabase(db);
    const { lastInsertRowid } = store
      .insert(table)
      .values({
        incidentId: incident.incidentId,
        monitorUid: monitorUid(db, incident.monitorId),
        monitorName: incident.monitorName,
        origin: incident.origin,
        startedAt: incident.startedAt,
        endedAt: incident.endedAt,
        reason: incident.reason,
        httpStatus: incident.httpStatus,
        failureClass: failureClass(incident.reason, incident.httpStatus),
        hostKey: context.hostKey,
        cause: input.cause,
        diagnosis: input.diagnosis,
        solution: input.solution,
        prevention: input.prevention,
        author,
        createdAt: now,
        updatedAt: now,
      })
      .run();
    const resolutionId = Number(lastInsertRowid);
    for (const uid of context.dependencies)
      store.insert(knowledgeResolutionDependencies).values({ resolutionId, monitorUid: uid }).run();
    return get(db, resolutionId);
  });
}

function update(
  db: DatabaseSync,
  id: number,
  input: ResolutionFields & { version: number },
  now: number,
): Resolution {
  refuseCredentials(input.solution, input.diagnosis, input.prevention);
  return atomically(db, () => {
    if (get(db, id).version !== input.version) throw new KnowledgeError('knowledge-conflict');
    const { cause, diagnosis, solution, prevention } = input;
    syncDatabase(db)
      .update(table)
      .set({
        cause,
        diagnosis,
        solution,
        prevention,
        updatedAt: now,
        version: input.version + 1,
      })
      .where(eq(table.id, id))
      .run();
    return get(db, id);
  });
}

function remove(db: DatabaseSync, id: number) {
  const done = syncDatabase(db).delete(table).where(eq(table.id, id)).run();
  if (!done.changes) throw new KnowledgeError('knowledge-not-found');
}

function textFilter(term: string) {
  return or(
    contains(table.solution, term),
    contains(table.diagnosis, term),
    contains(table.prevention, term),
    contains(table.monitorName, term),
  );
}

/** Everything older than the `endedAt_id` a page ended on. */
function afterCursor(cursor: string) {
  const [endedAt, id] = cursor.split('_').map(Number) as [number, number];
  return or(lt(table.endedAt, endedAt), and(eq(table.endedAt, endedAt), lt(table.id, id)));
}

function filters(db: DatabaseSync, query: ResolutionQuery, now: number) {
  const term = query.q?.trim();
  const monitor =
    query.monitorId === undefined
      ? query.monitorUid
      : (knownMonitorUid(db, Number(query.monitorId)) ?? '');
  return and(
    term ? textFilter(term) : undefined,
    monitor === undefined ? undefined : eq(table.monitorUid, monitor),
    query.cause ? eq(table.cause, query.cause) : undefined,
    query.days === undefined ? undefined : gte(table.endedAt, now - Number(query.days) * DAY),
    query.cursor ? afterCursor(query.cursor) : undefined,
  );
}

function list(db: DatabaseSync, query: ResolutionQuery, limit: number, now: number) {
  const rows = syncDatabase(db)
    .select()
    .from(table)
    .where(filters(db, query, now))
    .orderBy(desc(table.endedAt), desc(table.id))
    .limit(limit + 1)
    .all();
  const page = rows.slice(0, limit);
  const last = page.at(-1);
  return {
    resolutions: page.map((row) => toResolution(db, row)),
    nextCursor: rows.length > limit && last ? `${last.endedAt}_${last.id}` : null,
  };
}

/** Incidents of one monitor with a recorded solution. */
function documented(db: DatabaseSync, monitorId: number): number[] {
  return syncDatabase(db)
    .select({ id: serviceIncidents.id })
    .from(table)
    .innerJoin(serviceIncidents, eq(serviceIncidents.id, table.incidentId))
    .where(eq(serviceIncidents.serviceId, monitorId))
    .orderBy(desc(serviceIncidents.id))
    .limit(500)
    .all()
    .map((row) => row.id);
}

function undocumented(db: DatabaseSync, monitorId?: number) {
  const store = syncDatabase(db);
  return readResolvedIncidents(db, {
    where: and(
      notExists(
        store.select({ id: table.id }).from(table).where(eq(table.incidentId, serviceIncidents.id)),
      ),
      monitorId === undefined ? undefined : eq(serviceIncidents.serviceId, monitorId),
    ),
    limit: PAGE,
  });
}

/** Every current monitor and the ones only remembered by their records, by name. */
function rememberedMonitors(db: DatabaseSync) {
  const store = syncDatabase(db);
  const current = store
    .select({ id: monitors.id, uid: knowledgeMonitors.uid, name: monitors.name })
    .from(monitors)
    .leftJoin(knowledgeMonitors, eq(knowledgeMonitors.monitorId, monitors.id))
    .all();
  const removed = store
    .select({ uid: table.monitorUid, name: max(table.monitorName) })
    .from(table)
    .where(
      notExists(
        store
          .select({ uid: knowledgeMonitors.uid })
          .from(knowledgeMonitors)
          .where(eq(knowledgeMonitors.uid, table.monitorUid)),
      ),
    )
    .groupBy(table.monitorUid)
    .all()
    .map(({ uid, name }) => ({ id: null, uid, name: name ?? '' }));
  return [...current, ...removed].sort((a, b) => a.name.localeCompare(b.name));
}

export function createResolutionStore(db: DatabaseSync) {
  return {
    get: (id: number) => get(db, id),
    ofIncident(incidentId: number) {
      const row = readRow(db, eq(table.incidentId, incidentId));
      return row ? toResolution(db, row) : null;
    },
    create: (input: ResolutionFields & { incidentId: number }, author: string, now = Date.now()) =>
      create(db, input, author, now),
    update: (id: number, input: ResolutionFields & { version: number }, now = Date.now()) =>
      update(db, id, input, now),
    remove: (id: number) => remove(db, id),
    list: (query: ResolutionQuery, limit = PAGE, now = Date.now()) => list(db, query, limit, now),
    documented: (monitorId: number) => documented(db, monitorId),
    undocumented: (monitorId?: number) => undocumented(db, monitorId),
    monitors: () => rememberedMonitors(db),
  };
}

export type ResolutionStore = ReturnType<typeof createResolutionStore>;
