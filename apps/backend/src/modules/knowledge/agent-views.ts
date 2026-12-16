import type { DatabaseSync } from 'node:sqlite';
import type { KnowledgeAuthor, Resolution, Run } from '@homora/contracts';
import { redactCredentials, type InsightWindow } from '@homora/shared';
import { KnowledgeError } from './errors.js';
import { knowledgeSummary } from './insights/index.js';
import { createResolutionStore } from './resolutions.js';
import { getRunbook, listRunbooks, runbookHistory } from './runbooks.js';
import { getRun, listRuns } from './runs.js';
import { similarIncidents } from './similarity/index.js';

/** Runs carry notes per step, so fewer of them go out at once. */
const RUNS = 10;

/** Agents learn whether a person or an agent wrote something, never who. */
const anonymous = <T extends { author: KnowledgeAuthor }>({ author, ...rest }: T) => ({
  ...rest,
  authorKind: author.kind,
});

/** Anything that looks like a credential is masked, whatever way it got into the text. */
function redacted(value: unknown): unknown {
  if (typeof value === 'string') return redactCredentials(value);
  if (Array.isArray(value)) return value.map((item) => redacted(item));
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, redacted(item)]));
}

/** What identifies the incident behind a record; only for agents that may read incidents. */
const INCIDENT_FIELDS = [
  'incidentId',
  'origin',
  'startedAt',
  'endedAt',
  'reason',
  'httpStatus',
] as const;
function source<T extends object>(record: T, incidents: boolean): Partial<T> {
  if (incidents) return record;
  const hidden = new Set<string>(INCIDENT_FIELDS);
  return Object.fromEntries(
    Object.entries(record).filter(([key]) => !hidden.has(key)),
  ) as Partial<T>;
}

const resolutionView = (resolution: Resolution, incidents: boolean) =>
  source(anonymous(resolution), incidents);

const runView = (run: Run, incidents: boolean) => ({
  id: run.id,
  revision: run.revision,
  startedByKind: run.startedBy.kind,
  startedAt: run.startedAt,
  endedAt: run.endedAt,
  result: run.result,
  notes: run.notes,
  steps: run.content.steps.map((step) => {
    const saved = run.progress.find((item) => item.stepId === step.id);
    return { title: step.title, done: saved?.done ?? false, note: saved?.note ?? '' };
  }),
  ...(incidents ? { incidentId: run.incidentId } : {}),
});

type Search = {
  query?: string;
  monitorId?: number;
  cause?: Resolution['cause'];
  archived?: boolean;
  resolutionCursor?: string;
  runbookCursor?: string;
};

/** A list entry: the facts and the start of the solution; the rest is read by id. */
function excerptView(resolution: Resolution, incidents: boolean) {
  const view: Record<string, unknown> = source(anonymous(resolution), incidents);
  for (const field of ['diagnosis', 'prevention', 'solution']) delete view[field];
  return { ...view, excerpt: resolution.solution.slice(0, 280) };
}

function search(db: DatabaseSync, input: Search, incidents: boolean) {
  const solutions = createResolutionStore(db).list({
    q: input.query,
    monitorId: input.monitorId,
    cause: input.cause,
    cursor: input.resolutionCursor,
  });
  const books = listRunbooks(db, {
    q: input.query,
    monitorId: input.monitorId,
    archived: input.archived ? 'true' : 'false',
    cursor: input.runbookCursor,
  });
  return {
    resolutions: solutions.resolutions.map((record) => excerptView(record, incidents)),
    nextResolutionCursor: solutions.nextCursor,
    // A cause belongs to solutions, so it does not narrow runbooks.
    runbooks: books.runbooks,
    nextRunbookCursor: books.nextCursor,
  };
}

function runbook(db: DatabaseSync, id: number, revision?: number) {
  const { author, content, ...book } = getRunbook(db, id);
  const history = runbookHistory(db, id);
  const chosen = revision === undefined ? undefined : history.find((r) => r.revision === revision);
  if (revision !== undefined && !chosen) throw new KnowledgeError('knowledge-not-found');
  return {
    ...book,
    authorKind: (chosen?.author ?? author).kind,
    content: chosen?.content ?? content,
    ...(chosen ? { shownRevision: chosen.revision } : {}),
    history: history.map((entry) => ({
      revision: entry.revision,
      createdAt: entry.createdAt,
      authorKind: entry.author.kind,
    })),
  };
}

/** Every read an agent can make, already bounded, anonymous and redacted. */
export function agentReads(db: DatabaseSync) {
  return {
    search: (input: Search, incidents: boolean) => redacted(search(db, input, incidents)),
    resolution: (id: number, incidents: boolean) =>
      redacted(resolutionView(createResolutionStore(db).get(id), incidents)),
    runbook: (id: number, revision?: number) => redacted(runbook(db, id, revision)),
    runs(runbookId: number, cursor: string | undefined, incidents: boolean) {
      const page = listRuns(db, { runbookId, cursor }, RUNS);
      return redacted({
        runs: page.runs.map((run) => runView(getRun(db, run.id), incidents)),
        nextCursor: page.nextCursor,
      });
    },
    similar(incidentId: number) {
      const items = similarIncidents(db, incidentId);
      if (!items) throw new KnowledgeError('incident-not-found');
      return redacted({ items });
    },
    insights: (days: InsightWindow, monitorId?: number) =>
      redacted(knowledgeSummary(db, { days, monitorId })),
  };
}
