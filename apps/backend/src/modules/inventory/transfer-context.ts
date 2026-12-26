/** What the writers of an imported section share: id mapping, the report and safe attempts. */
import type { DatabaseSync } from 'node:sqlite';
import type { InventoryImportReport, InventoryNoticeCode } from '@homora/shared';
import { InventoryError } from './errors.js';

export type ImportContext = {
  db: DatabaseSync;
  /** File ids to the ids used here: the same, an existing record reused, or a copy's. */
  ids: Map<string, string>;
  /** File ids of the records this import creates; only they receive histories. */
  fresh: Set<string>;
  report: InventoryImportReport;
  added: number;
};

export const importContext = (db: DatabaseSync): ImportContext => ({
  db,
  ids: new Map(),
  fresh: new Set(),
  report: { records: [], notices: [] },
  added: 0,
});

export const notice = (
  context: ImportContext,
  code: InventoryNoticeCode,
  name: string,
  item?: string,
) => context.report.notices.push({ code, name, ...(item === undefined ? {} : { item }) });

const refused = (error: unknown) =>
  error instanceof InventoryError ||
  (error instanceof Error && error.message.includes('constraint failed'));

/**
 * Adds one thing, or nothing of it: a rule it breaks here (a taken position, a full limit) leaves
 * the rest of the file to go on, and is reported under `name`.
 */
export function attempt(context: ImportContext, name: string, work: () => void) {
  context.db.exec('SAVEPOINT inventory_item');
  try {
    work();
    context.db.exec('RELEASE inventory_item');
    context.added += 1;
    return true;
  } catch (error) {
    context.db.exec('ROLLBACK TO inventory_item');
    context.db.exec('RELEASE inventory_item');
    if (!refused(error)) throw error;
    notice(context, 'not-added', name);
    return false;
  }
}

/** The local id a file id stands for; an unknown one stays as is and is refused where used. */
export const local = (context: ImportContext, fileUid: string) =>
  context.ids.get(fileUid) ?? fileUid;
export const localOrNull = (context: ImportContext, fileUid: string | null) =>
  fileUid === null ? null : local(context, fileUid);
