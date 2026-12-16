import type { DatabaseSync } from 'node:sqlite';
import { and, eq, isNull } from 'drizzle-orm';
import {
  auditEvents,
  capacityIncidents,
  capacityRules,
  capacitySeries,
  syncDatabase,
} from '@homora/db';
import { createCapacityStore } from './storage/index.js';
import { capacityTransaction } from './storage/index.js';

/** A replaced or revoked source closes its rules without fabricating a recovery. */
export function retireCapacitySource(
  sqlite: DatabaseSync,
  sourceKind: 'agent' | 'integration-host',
  sourceId: string,
  reason: 'source-changed' | 'source-removed',
  at: number,
) {
  const db = syncDatabase(sqlite);
  const store = createCapacityStore(sqlite);
  return capacityTransaction(sqlite, () => {
    const rows = db
      .select({ id: capacitySeries.id })
      .from(capacitySeries)
      .where(
        and(
          eq(capacitySeries.sourceKind, sourceKind),
          eq(capacitySeries.sourceId, sourceId),
          isNull(capacitySeries.retiredAt),
        ),
      )
      .all();
    for (const row of rows) {
      store.cancelPending(row.id);
      db.update(capacityIncidents)
        .set({ endedAt: at, disposition: reason })
        .where(and(eq(capacityIncidents.seriesId, row.id), isNull(capacityIncidents.endedAt)))
        .run();
      db.update(capacityRules)
        .set({ enabled: false, updatedAt: at })
        .where(eq(capacityRules.seriesId, row.id))
        .run();
      db.update(capacitySeries).set({ retiredAt: at }).where(eq(capacitySeries.id, row.id)).run();
      db.insert(auditEvents)
        .values({
          actor: 'system',
          action: 'capacity-series-retire',
          result: 'ok',
          createdAt: at,
          detail: row.id,
        })
        .run();
    }
    return rows.length;
  });
}
