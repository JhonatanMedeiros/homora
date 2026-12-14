import type { DatabaseSync } from 'node:sqlite';
import { asc, eq } from 'drizzle-orm';
import type { PortableRunbook } from '@homora/contracts';
import { knowledgeRunbooks, monitors, services, syncDatabase } from '@homora/db';
import type { ImportIssue, ImportPlan } from '@homora/shared';
import { atomically } from './database.js';
import { createRunbook, setArchived } from './runbook-writes.js';
import { boundMonitors, contentOf, currentRunbook } from './runbooks.js';
import { planRunbooks, type LocalMonitor } from './transfer-plan.js';

/** Every monitor with the address of its service card, when it has one. */
function localMonitors(db: DatabaseSync): LocalMonitor[] {
  return syncDatabase(db)
    .select({ id: monitors.id, name: monitors.name, url: services.url })
    .from(monitors)
    .leftJoin(services, eq(services.id, monitors.id))
    .all()
    .map(({ id, name, url }) => ({ id, name, url: url ?? undefined }));
}

function allRunbooks(db: DatabaseSync) {
  return syncDatabase(db)
    .select({ id: knowledgeRunbooks.id })
    .from(knowledgeRunbooks)
    .orderBy(asc(knowledgeRunbooks.id))
    .all()
    .map(({ id }) => {
      const { book, revision } = currentRunbook(db, id);
      return {
        id,
        uid: book.uid,
        archived: book.archivedAt !== null,
        content: contentOf(revision),
      };
    });
}

/** Current definitions only: no history, run, incident or note goes into a file. */
function exported(db: DatabaseSync): PortableRunbook[] {
  const addresses = new Map(localMonitors(db).map((monitor) => [monitor.id, monitor.url]));
  return allRunbooks(db).map(({ id, uid, archived, content }) =>
    Object.assign({ id: uid, ...content }, archived ? { archived } : {}, {
      monitors: boundMonitors(db, id).map(({ id: monitorId, name }) => {
        const url = addresses.get(monitorId);
        return url ? { name, url } : { name };
      }),
    }),
  );
}

export type RunbookImport = {
  items: readonly PortableRunbook[];
  /** Add conflicting runbooks as copies instead of skipping them. */
  copy?: boolean;
  /** Services the same file is about to add, so a preview does not report them as missing. */
  incoming?: readonly { name: string; url?: string }[];
};

function plan(db: DatabaseSync, input: RunbookImport) {
  const incoming = (input.incoming ?? []).map(({ name, url }) => ({ id: null, name, url }));
  return planRunbooks(input.items, {
    runbooks: allRunbooks(db),
    monitors: [...localMonitors(db), ...incoming],
    copy: input.copy === true,
  });
}

export function createRunbookTransfer(db: DatabaseSync) {
  return {
    read: () => exported(db),
    /** Adds what a preview or an apply reports to the plan of the whole file. */
    report(target: ImportPlan, input: RunbookImport) {
      if (input.items.length === 0) return;
      const { entries, issues } = plan(db, input);
      const added = entries.filter((entry) => entry.content !== null).length;
      target.runbooks = entries.map(({ title, status }) => ({ title, status }));
      target.summary.newRunbooks = added;
      target.summary.duplicates += entries.filter((entry) => entry.status === 'duplicate').length;
      for (const issue of issues as ImportIssue[]) {
        target.issues.push(issue);
        target.summary[issue.severity === 'error' ? 'errors' : 'warnings'] += 1;
      }
    },
    /** Creates what the plan adds. Nothing existing is changed. */
    apply(input: RunbookImport, author: string, now = Date.now()) {
      return atomically(db, () => {
        let created = 0;
        for (const entry of plan(db, input).entries) {
          if (!entry.content) continue;
          const fields = { content: entry.content, monitorIds: entry.monitorIds };
          const book = createRunbook(db, { fields, author, uid: entry.uid }, now);
          if (entry.archived)
            setArchived(db, book.id, { archived: true, version: book.version }, now);
          created += 1;
        }
        return created;
      });
    },
    /** One transaction for the whole file, so a failure leaves nothing half imported. */
    transaction: <T>(work: () => T) => atomically(db, work),
  };
}
