import type { DatabaseSync } from 'node:sqlite';
import {
  and,
  count,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  lt,
  ne,
  or,
  type SQL,
} from 'drizzle-orm';
import { z } from 'zod';
import type { Runbook, RunbookQuery, RunbookRevision, RunbookSummary } from '@homora/contracts';
import {
  knowledgeRunbookMonitors,
  knowledgeRunbookRevisions,
  knowledgeRunbooks,
  knowledgeRuns,
  monitors,
  syncDatabase,
} from '@homora/db';
import { runbookReferences, type RunbookContent } from '@homora/shared';
import { authorOf } from './authors.js';
import { KnowledgeError } from './errors.js';
import { contains } from './input.js';

const PAGE = 20;
const REVISIONS = 100;

const books = knowledgeRunbooks;
const revisions = knowledgeRunbookRevisions;
const bindings = knowledgeRunbookMonitors;

const stepsSchema = z.array(z.object({ id: z.string(), title: z.string(), detail: z.string() }));

export type RunbookRevisionRow = typeof knowledgeRunbookRevisions.$inferSelect;

export const contentOf = (row: RunbookRevisionRow): RunbookContent => ({
  title: row.title,
  purpose: row.purpose,
  applicability: row.applicability,
  instructions: row.instructions,
  steps: stepsSchema.parse(JSON.parse(row.steps)),
});

/** Each runbook with its current revision. */
const current = (db: DatabaseSync) =>
  syncDatabase(db)
    .select({ book: books, revision: revisions })
    .from(books)
    .innerJoin(
      revisions,
      and(eq(revisions.runbookId, books.id), eq(revisions.revision, books.revision)),
    );

type Current = ReturnType<ReturnType<typeof current>['all']>[number];

const boundMonitors = (db: DatabaseSync, runbookId: number) =>
  syncDatabase(db)
    .select({ id: monitors.id, name: monitors.name })
    .from(bindings)
    .innerJoin(monitors, eq(monitors.id, bindings.monitorId))
    .where(eq(bindings.runbookId, runbookId))
    .orderBy(monitors.name, monitors.id)
    .all();

export function summaryOf(db: DatabaseSync, { book, revision }: Current): RunbookSummary {
  return {
    id: book.id,
    uid: book.uid,
    title: revision.title,
    purpose: revision.purpose,
    revision: book.revision,
    archivedAt: book.archivedAt,
    updatedAt: book.updatedAt,
    stepCount: contentOf(revision).steps.length,
    monitors: boundMonitors(db, book.id),
  };
}

const refOf = ({ book, revision }: Current) => ({
  id: book.id,
  uid: book.uid,
  title: revision.title,
});

export function currentRunbook(db: DatabaseSync, id: number): Current {
  const row = current(db).where(eq(books.id, id)).get();
  if (!row) throw new KnowledgeError('knowledge-not-found');
  return row;
}

/** Other runbooks whose current text links to this one. */
function referencing(db: DatabaseSync, id: number, uid: string) {
  const reference = `runbook:${uid}`;
  return current(db)
    .where(
      and(
        ne(books.id, id),
        or(
          contains(revisions.instructions, reference),
          contains(revisions.steps, reference),
          contains(revisions.purpose, reference),
          contains(revisions.applicability, reference),
        ),
      ),
    )
    .limit(50)
    .all()
    .map((row) => refOf(row));
}

export function runCount(db: DatabaseSync, runbookId: number): number {
  return (
    syncDatabase(db)
      .select({ total: count() })
      .from(knowledgeRuns)
      .where(eq(knowledgeRuns.runbookId, runbookId))
      .get()?.total ?? 0
  );
}

export function getRunbook(db: DatabaseSync, id: number): Runbook {
  const row = currentRunbook(db, id);
  const content = contentOf(row.revision);
  const uids = runbookReferences(content);
  return {
    ...summaryOf(db, row),
    version: row.book.version,
    createdAt: row.book.createdAt,
    content,
    author: authorOf(db, row.revision.author),
    references:
      uids.length > 0
        ? current(db)
            .where(inArray(books.uid, uids))
            .all()
            .map((found) => refOf(found))
        : [],
    referencedBy: referencing(db, id, row.book.uid),
    runCount: runCount(db, id),
  };
}

export function runbookHistory(db: DatabaseSync, id: number): RunbookRevision[] {
  currentRunbook(db, id);
  return syncDatabase(db)
    .select()
    .from(revisions)
    .where(eq(revisions.runbookId, id))
    .orderBy(desc(revisions.revision))
    .limit(REVISIONS)
    .all()
    .map((row) => ({
      revision: row.revision,
      author: authorOf(db, row.author),
      createdAt: row.createdAt,
      content: contentOf(row),
    }));
}

const boundTo = (db: DatabaseSync, monitorId: number) =>
  inArray(
    books.id,
    syncDatabase(db)
      .select({ id: bindings.runbookId })
      .from(bindings)
      .where(eq(bindings.monitorId, monitorId)),
  );

function textFilter(term: string) {
  return or(
    contains(revisions.title, term),
    contains(revisions.purpose, term),
    contains(revisions.applicability, term),
    contains(revisions.instructions, term),
    contains(revisions.steps, term),
  );
}

function afterCursor(cursor: string): SQL | undefined {
  const [updatedAt, id] = cursor.split('_').map(Number) as [number, number];
  return or(lt(books.updatedAt, updatedAt), and(eq(books.updatedAt, updatedAt), lt(books.id, id)));
}

/** Active runbooks by default; `archived=true` lists only the archived ones. */
export function listRunbooks(db: DatabaseSync, query: RunbookQuery, limit = PAGE) {
  const term = query.q?.trim();
  const rows = current(db)
    .where(
      and(
        query.archived === 'true' ? isNotNull(books.archivedAt) : isNull(books.archivedAt),
        term ? textFilter(term) : undefined,
        query.monitorId === undefined ? undefined : boundTo(db, Number(query.monitorId)),
        query.cursor ? afterCursor(query.cursor) : undefined,
      ),
    )
    .orderBy(desc(books.updatedAt), desc(books.id))
    .limit(limit + 1)
    .all();
  const page = rows.slice(0, limit);
  const last = page.at(-1)?.book;
  return {
    runbooks: page.map((row) => summaryOf(db, row)),
    nextCursor: rows.length > limit && last ? `${last.updatedAt}_${last.id}` : null,
  };
}
