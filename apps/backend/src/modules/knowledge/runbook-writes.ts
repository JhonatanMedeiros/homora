import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { eq, inArray } from 'drizzle-orm';
import type { Runbook, RunbookContentInput, RunbookFields } from '@homora/contracts';
import {
  knowledgeResolutions,
  knowledgeRunbookMonitors,
  knowledgeRunbookRevisions,
  knowledgeRunbooks,
  monitors,
  syncDatabase,
} from '@homora/db';
import { runbookTexts, type RunbookContent } from '@homora/shared';
import { atomically } from './database.js';
import { KnowledgeError } from './errors.js';
import { refuseCredentials } from './input.js';
import { contentOf, currentRunbook, getRunbook } from './runbooks.js';

const books = knowledgeRunbooks;
const revisions = knowledgeRunbookRevisions;
const bindings = knowledgeRunbookMonitors;

/** Keeps the id of a step that already existed, so a later run can tell the steps apart. */
export function withStepIds(
  input: RunbookContentInput,
  known: ReadonlySet<string> | 'any',
): RunbookContent {
  const used = new Set<string>();
  const steps = input.steps.map(({ id, title, detail }) => {
    const keep = id !== undefined && !used.has(id) && (known === 'any' || known.has(id));
    const stepId = keep ? id : randomUUID();
    used.add(stepId);
    return { id: stepId, title, detail };
  });
  return { ...input, steps };
}

function addRevision(
  db: DatabaseSync,
  row: { runbookId: number; revision: number; author: string; createdAt: number },
  content: RunbookContent,
  sourceResolutionId: number | undefined,
) {
  // A source that is gone by now is not an error: the text is the reviewed one either way.
  const source =
    sourceResolutionId === undefined
      ? undefined
      : syncDatabase(db)
          .select({ id: knowledgeResolutions.id })
          .from(knowledgeResolutions)
          .where(eq(knowledgeResolutions.id, sourceResolutionId))
          .get();
  syncDatabase(db)
    .insert(revisions)
    .values({
      ...row,
      title: content.title,
      purpose: content.purpose,
      applicability: content.applicability,
      instructions: content.instructions,
      steps: JSON.stringify(content.steps),
      sourceResolutionId: source?.id ?? null,
    })
    .run();
}

function bind(db: DatabaseSync, runbookId: number, monitorIds: readonly number[]) {
  const wanted = [...new Set(monitorIds)];
  const store = syncDatabase(db);
  if (wanted.length > 0) {
    const found = store
      .select({ id: monitors.id })
      .from(monitors)
      .where(inArray(monitors.id, wanted))
      .all();
    if (found.length !== wanted.length) throw new KnowledgeError('service-not-found');
  }
  store.delete(bindings).where(eq(bindings.runbookId, runbookId)).run();
  for (const monitorId of wanted) store.insert(bindings).values({ runbookId, monitorId }).run();
}

export type NewRunbook = { fields: RunbookFields; author: string; uid?: string };

/** `uid` keeps the identity an imported runbook already had. */
export function createRunbook(
  db: DatabaseSync,
  { fields, author, uid }: NewRunbook,
  now = Date.now(),
): Runbook {
  refuseCredentials(...runbookTexts(fields.content));
  return atomically(db, () => {
    const { lastInsertRowid } = syncDatabase(db)
      .insert(books)
      .values({ uid: uid ?? randomUUID(), createdAt: now, updatedAt: now })
      .run();
    const runbookId = Number(lastInsertRowid);
    addRevision(
      db,
      { runbookId, revision: 1, author, createdAt: now },
      withStepIds(fields.content, uid === undefined ? new Set() : 'any'),
      fields.sourceResolutionId,
    );
    bind(db, runbookId, fields.monitorIds);
    return getRunbook(db, runbookId);
  });
}

export type RunbookChange = { id: number; fields: RunbookFields & { version: number } };

/** Changed text becomes a new revision; changed bindings alone only raise the version. */
export function updateRunbook(
  db: DatabaseSync,
  { id, fields }: RunbookChange,
  author: string,
  now = Date.now(),
): Runbook {
  refuseCredentials(...runbookTexts(fields.content));
  return atomically(db, () => {
    const { book, revision } = currentRunbook(db, id);
    if (book.version !== fields.version) throw new KnowledgeError('knowledge-conflict');
    const before = contentOf(revision);
    const content = withStepIds(fields.content, new Set(before.steps.map((step) => step.id)));
    const changed = JSON.stringify(content) !== JSON.stringify(before);
    const number = changed ? book.revision + 1 : book.revision;
    if (changed)
      addRevision(
        db,
        { runbookId: id, revision: number, author, createdAt: now },
        content,
        fields.sourceResolutionId,
      );
    bind(db, id, fields.monitorIds);
    syncDatabase(db)
      .update(books)
      .set({ revision: number, version: book.version + 1, updatedAt: now })
      .where(eq(books.id, id))
      .run();
    return getRunbook(db, id);
  });
}

export function setArchived(
  db: DatabaseSync,
  id: number,
  { archived, version }: { archived: boolean; version: number },
  now = Date.now(),
): Runbook {
  return atomically(db, () => {
    const { book } = currentRunbook(db, id);
    if (book.version !== version) throw new KnowledgeError('knowledge-conflict');
    syncDatabase(db)
      .update(books)
      .set({ archivedAt: archived ? now : null, version: version + 1, updatedAt: now })
      .where(eq(books.id, id))
      .run();
    return getRunbook(db, id);
  });
}

/** Refused while a run or another runbook's text points at it; bindings go with it. */
export function removeRunbook(db: DatabaseSync, id: number) {
  atomically(db, () => {
    const { runCount, referencedBy } = getRunbook(db, id);
    if (runCount > 0 || referencedBy.length > 0) throw new KnowledgeError('runbook-referenced');
    syncDatabase(db).delete(books).where(eq(books.id, id)).run();
  });
}
