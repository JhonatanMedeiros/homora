import type { DatabaseSync } from 'node:sqlite';
import { eq } from 'drizzle-orm';
import { monitors, serviceGroups, syncDatabase } from '@homora/db';
import type { AlertRoutingRule } from '@homora/contracts';

export function validateAlertSelectorReferences(
  db: DatabaseSync,
  selector: AlertRoutingRule['selector'],
) {
  for (const [table, ids] of [
    [monitors, selector.monitorIds ?? []],
    [serviceGroups, selector.groupIds ?? []],
  ] as const) {
    if (new Set(ids).size !== ids.length) throw new Error('Duplicate reference');
    if (
      ids.some(
        (id) =>
          !syncDatabase(db).select({ id: table.id }).from(table).where(eq(table.id, id)).get(),
      )
    )
      throw new Error('Missing reference');
  }
}
