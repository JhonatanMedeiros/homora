import type { DatabaseSync } from 'node:sqlite';
import { and, desc, eq, inArray, isNull, lte, ne, or, type SQL } from 'drizzle-orm';
import type { SimilarIncident } from '@homora/contracts';
import { knowledgeResolutionDependencies, knowledgeResolutions, syncDatabase } from '@homora/db';
import { failureClass, KNOWLEDGE_LIMITS } from '@homora/shared';
import { readIncidentFacts, type IncidentFacts } from '../../monitoring/index.js';
import { incidentContext } from '../context.js';
import { knownMonitorUid } from '../identity.js';
import { toResolution, type ResolutionRow } from '../resolutions.js';
import { rankSimilar, type IncidentSignature } from './similarity.js';

export const SIMILAR_MAX = 5;
/** How many of the most recent records each way of matching looks at. */
const CANDIDATES = 200;

const table = knowledgeResolutions;
const links = knowledgeResolutionDependencies;

/** Records of incidents that were over when this one started, and are not this one. */
const earlier = (incident: IncidentFacts) =>
  and(
    lte(table.endedAt, incident.startedAt),
    or(isNull(table.incidentId), ne(table.incidentId, incident.incidentId)),
  );

function newest(db: DatabaseSync, where: SQL | undefined): ResolutionRow[] {
  return syncDatabase(db)
    .select()
    .from(table)
    .where(where)
    .orderBy(desc(table.endedAt), desc(table.id))
    .limit(CANDIDATES)
    .all();
}

/** Same failure on a shared dependency, found through the dependency index. */
function sharingDependency(db: DatabaseSync, incident: IncidentFacts, of: IncidentSignature) {
  if (of.failureClass === null || of.dependencies.length === 0) return [];
  const ids = syncDatabase(db)
    .select({ id: links.resolutionId })
    .from(links)
    .where(inArray(links.monitorUid, [...of.dependencies]));
  return newest(
    db,
    and(eq(table.failureClass, of.failureClass), inArray(table.id, ids), earlier(incident)),
  );
}

function candidateRows(db: DatabaseSync, incident: IncidentFacts, of: IncidentSignature) {
  const byMonitor =
    of.monitorUid === null
      ? []
      : newest(db, and(eq(table.monitorUid, of.monitorUid), earlier(incident)));
  const byHost =
    of.failureClass === null || of.hostKey === null
      ? []
      : newest(
          db,
          and(
            eq(table.failureClass, of.failureClass),
            eq(table.hostKey, of.hostKey),
            earlier(incident),
          ),
        );
  const rows = [...byMonitor, ...byHost, ...sharingDependency(db, incident, of)];
  return [...new Map(rows.map((row) => [row.id, row])).values()];
}

/** For each candidate, the dependencies it has in common with the incident. */
function sharedDependencies(db: DatabaseSync, ids: number[], dependencies: readonly string[]) {
  const shared = new Map<number, string[]>();
  if (ids.length === 0 || dependencies.length === 0) return shared;
  const rows = syncDatabase(db)
    .select()
    .from(links)
    .where(and(inArray(links.resolutionId, ids), inArray(links.monitorUid, [...dependencies])))
    .all();
  for (const { resolutionId, monitorUid } of rows)
    shared.set(resolutionId, [...(shared.get(resolutionId) ?? []), monitorUid]);
  return shared;
}

const EXCERPT = 280;
const excerpt = (text: string) =>
  text.length > EXCERPT ? `${text.slice(0, EXCERPT).trimEnd()}…` : text;

export function signatureOf(db: DatabaseSync, incident: IncidentFacts): IncidentSignature {
  return {
    ...incidentContext(db, incident.incidentId),
    monitorUid: knownMonitorUid(db, incident.monitorId),
    failureClass: failureClass(incident.reason, incident.httpStatus),
    httpStatus: incident.httpStatus,
  };
}

/** The documented earlier incidents most like this one; null when there is no such incident. */
export function similarIncidents(db: DatabaseSync, incidentId: number): SimilarIncident[] | null {
  const incident = readIncidentFacts(db, incidentId);
  if (!incident) return null;
  const reference = signatureOf(db, incident);
  const rows = candidateRows(db, incident, reference);
  const shared = sharedDependencies(
    db,
    rows.map((row) => row.id),
    reference.dependencies,
  );
  const candidates = rows.map((row) =>
    Object.assign(row, { dependencies: shared.get(row.id) ?? [] }),
  );
  return rankSimilar(reference, candidates, SIMILAR_MAX).map(({ candidate, matches }) => {
    const resolution = toResolution(db, candidate);
    return {
      resolutionId: resolution.id,
      incidentId: resolution.incidentId,
      monitor: resolution.monitor,
      startedAt: resolution.startedAt,
      endedAt: resolution.endedAt,
      reason: resolution.reason,
      httpStatus: resolution.httpStatus,
      cause: resolution.cause,
      excerpt: excerpt(resolution.solution.slice(0, KNOWLEDGE_LIMITS.solution)),
      matches,
    };
  });
}
