import type { DatabaseSync } from 'node:sqlite';
import { eq } from 'drizzle-orm';
import { monitors, serviceGroups, syncDatabase } from '@homora/db';
import type { AlertRoutingRule } from '@homora/contracts';

/** A rule or selector that names something twice or something that does not exist. */
export class AlertReferenceError extends Error {}

export function validateAlertSelectorReferences(
  db: DatabaseSync,
  selector: AlertRoutingRule['selector'],
) {
  for (const [table, ids] of [
    [monitors, selector.monitorIds ?? []],
    [serviceGroups, selector.groupIds ?? []],
  ] as const) {
    if (new Set(ids).size !== ids.length) throw new AlertReferenceError('Duplicate reference');
    if (
      ids.some(
        (id) =>
          !syncDatabase(db).select({ id: table.id }).from(table).where(eq(table.id, id)).get(),
      )
    )
      throw new AlertReferenceError('Missing reference');
  }
}
