import type { DatabaseSync } from 'node:sqlite';
import { eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { capacitySeries, syncDatabase } from '@homora/db';
import { capacityTransaction } from './transaction.js';
import { seriesSchema } from './store-validation.js';

const MAX_SERIES = 500;
const MAX_SERIES_WITH_RETIRED = 1000;
export type CapacitySeriesInput = z.input<typeof seriesSchema>;

function sameIdentity(existing: typeof capacitySeries.$inferSelect, data: CapacitySeriesInput) {
  return (
    existing.sourceKind === data.sourceKind &&
    existing.sourceId === data.sourceId &&
    existing.resourceKey === data.resourceKey &&
    existing.metric === data.metric &&
    existing.unit === data.unit &&
    existing.generation === data.generation &&
    existing.intervalMs === data.intervalMs &&
    existing.retiredAt === null
  );
}
/** Registering an existing generation is idempotent, but cannot change its identity. */
export function registerCapacitySeries(sqlite: DatabaseSync, input: CapacitySeriesInput) {
  const data = seriesSchema.parse(input);
  const db = syncDatabase(sqlite);
  return capacityTransaction(sqlite, () => {
    const existing = db.select().from(capacitySeries).where(eq(capacitySeries.id, data.id)).get();
    if (3_600_000 % data.intervalMs !== 0) throw new Error('Invalid capacity interval');
    if (existing) {
      if (!sameIdentity(existing, data)) throw new Error('Capacity series identity changed');
      return existing;
    }
    const active = db
      .select({ id: capacitySeries.id })
      .from(capacitySeries)
      .where(isNull(capacitySeries.retiredAt))
      .limit(MAX_SERIES + 1)
      .all().length;
    if (active >= MAX_SERIES) throw new Error('Capacity series limit reached');
    const count = db
      .select({ id: capacitySeries.id })
      .from(capacitySeries)
      .limit(MAX_SERIES_WITH_RETIRED + 1)
      .all().length;
    if (count >= MAX_SERIES_WITH_RETIRED) throw new Error('Capacity history limit reached');
    return db.insert(capacitySeries).values(data).returning().get();
  });
}
