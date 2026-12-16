import type { DatabaseSync } from 'node:sqlite';
import { desc } from 'drizzle-orm';
import type { KnowledgeChange } from '@homora/contracts';
import { knowledgeResolutions, knowledgeRunbookRevisions, syncDatabase } from '@homora/db';
import { authorOf } from '../authors.js';

const RECENT = 30;

/** The newest solutions and runbook revisions, with who wrote them. */
export function recentChanges(db: DatabaseSync): KnowledgeChange[] {
  const store = syncDatabase(db);
  const solutions = store
    .select()
    .from(knowledgeResolutions)
    .orderBy(desc(knowledgeResolutions.createdAt), desc(knowledgeResolutions.id))
    .limit(RECENT)
    .all()
    .map((row) => ({
      kind: 'solution' as const,
      id: row.id,
      title: row.monitorName,
      revision: null,
      author: row.author,
      at: row.createdAt,
    }));
  const revisions = store
    .select()
    .from(knowledgeRunbookRevisions)
    .orderBy(desc(knowledgeRunbookRevisions.createdAt), desc(knowledgeRunbookRevisions.id))
    .limit(RECENT)
    .all()
    .map((row) => ({
      kind: 'runbook' as const,
      id: row.runbookId,
      title: row.title,
      revision: row.revision,
      author: row.author,
      at: row.createdAt,
    }));
  return [...solutions, ...revisions]
    .sort((a, b) => b.at - a.at)
    .slice(0, RECENT)
    .map((change) => Object.assign(change, { author: authorOf(db, change.author) }));
}
