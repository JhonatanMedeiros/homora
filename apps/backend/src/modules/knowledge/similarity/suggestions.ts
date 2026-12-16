import type { DatabaseSync } from 'node:sqlite';
import { and, desc, eq, isNotNull, isNull, ne } from 'drizzle-orm';
import type { RunbookSuggestion } from '@homora/contracts';
import { knowledgeRunbooks, knowledgeRuns, syncDatabase } from '@homora/db';
import { readIncidentFacts, type IncidentFacts } from '../../monitoring/index.js';
import { listRunbooks, summaryOf, currentRunbook } from '../runbooks.js';
import { signatureOf } from './similar.js';
import { comparable, matchingFacts } from './similarity.js';

const MAX = 10;
/** The most recent helpful runs that are compared. */
const RECENT = 200;

/** Active runbooks a person marked as helpful on an earlier incident comparable to this one. */
function helpedBefore(db: DatabaseSync, incident: IncidentFacts): number[] {
  const rows = syncDatabase(db)
    .select({ runbookId: knowledgeRuns.runbookId, incidentId: knowledgeRuns.incidentId })
    .from(knowledgeRuns)
    .innerJoin(knowledgeRunbooks, eq(knowledgeRunbooks.id, knowledgeRuns.runbookId))
    .where(
      and(
        eq(knowledgeRuns.result, 'helped'),
        isNotNull(knowledgeRuns.incidentId),
        ne(knowledgeRuns.incidentId, incident.incidentId),
        isNull(knowledgeRunbooks.archivedAt),
      ),
    )
    .orderBy(desc(knowledgeRuns.startedAt))
    .limit(RECENT)
    .all();
  const reference = signatureOf(db, incident);
  const matched = new Map<number, boolean>();
  const matches = (incidentId: number) => {
    let known = matched.get(incidentId);
    if (known === undefined) {
      const earlier = readIncidentFacts(db, incidentId);
      known =
        earlier !== null &&
        earlier.startedAt < incident.startedAt &&
        comparable(matchingFacts(reference, signatureOf(db, earlier)));
      matched.set(incidentId, known);
    }
    return known;
  };
  return [...new Set(rows.filter((row) => matches(row.incidentId!)).map((row) => row.runbookId))];
}

/**
 * Runbooks linked to the incident's monitor or that helped on a comparable one, each once with
 * its reasons. Null when there is no such incident.
 */
export function suggestRunbooks(db: DatabaseSync, incidentId: number): RunbookSuggestion[] | null {
  const incident = readIncidentFacts(db, incidentId);
  if (!incident) return null;
  const found = new Map<number, RunbookSuggestion>(
    listRunbooks(db, { monitorId: incident.monitorId }, MAX).runbooks.map((runbook) => [
      runbook.id,
      { runbook, reasons: ['linked-monitor'] },
    ]),
  );
  for (const id of helpedBefore(db, incident)) {
    const known = found.get(id);
    if (known) known.reasons.push('helped-before');
    else
      found.set(id, {
        runbook: summaryOf(db, currentRunbook(db, id)),
        reasons: ['helped-before'],
      });
  }
  // Both reasons first; the order within a group stays.
  return [...found.values()].sort((a, b) => b.reasons.length - a.reasons.length).slice(0, MAX);
}
