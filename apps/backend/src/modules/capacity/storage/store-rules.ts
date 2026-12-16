import type { DatabaseSync } from 'node:sqlite';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import {
  capacityDeliveries,
  capacityIncidents,
  capacityRules,
  capacitySeries,
  capacityTransitions,
  syncDatabase,
} from '@homora/db';
import { capacityTransaction } from './transaction.js';
import { initial, policySchema } from './store-validation.js';
import type { CapacityPolicy } from '../thresholds.js';

export function cancelCapacityPending(sqlite: DatabaseSync, seriesId: string) {
  const db = syncDatabase(sqlite);
  const transitions = db
    .select({ id: capacityTransitions.id })
    .from(capacityTransitions)
    .innerJoin(capacityIncidents, eq(capacityTransitions.incidentId, capacityIncidents.id))
    .where(eq(capacityIncidents.seriesId, seriesId));
  db.update(capacityDeliveries)
    .set({ status: 'cancelled' })
    .where(
      and(
        eq(capacityDeliveries.status, 'pending'),
        inArray(capacityDeliveries.transitionId, transitions),
      ),
    )
    .run();
}
export function configureCapacityRule(
  sqlite: DatabaseSync,
  seriesId: string,
  input: CapacityPolicy,
  now: number,
) {
  const policy = policySchema.parse(input);
  if (!Number.isSafeInteger(now) || now < 0) throw new Error('Invalid time');
  const db = syncDatabase(sqlite);
  return capacityTransaction(sqlite, () => {
    const series = db.select().from(capacitySeries).where(eq(capacitySeries.id, seriesId)).get();
    if (!series || series.retiredAt !== null || policy.intervalMs !== series.intervalMs)
      throw new Error('Invalid capacity series');
    const old = db.select().from(capacityRules).where(eq(capacityRules.seriesId, seriesId)).get();
    const revision = (old?.revision ?? 0) + 1;
    cancelCapacityPending(sqlite, seriesId);
    db.update(capacityIncidents)
      .set({ endedAt: now, disposition: 'rule-changed' })
      .where(and(eq(capacityIncidents.seriesId, seriesId), isNull(capacityIncidents.endedAt)))
      .run();
    db.insert(capacityRules)
      .values({
        seriesId,
        policy: JSON.stringify(policy),
        state: JSON.stringify(initial),
        revision,
        enabled: true,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: capacityRules.seriesId,
        set: {
          policy: JSON.stringify(policy),
          state: JSON.stringify(initial),
          maintenanceState: null,
          revision,
          enabled: true,
          updatedAt: now,
        },
      })
      .run();
    return revision;
  });
}
