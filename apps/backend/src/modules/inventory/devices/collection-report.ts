/**
 * How the last collection of a source went: when, what it covers, its access points and counts.
 * No client is named here, so it can be kept beside the consent and read without the sightings.
 */
import type { DatabaseSync } from 'node:sqlite';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { networkReadingSchema, type DeviceCollection } from '@homora/contracts';
import { inventoryDeviceSources, syncDatabase } from '@homora/db';
import { DEVICE_LIMITS, NETWORK_READ_FAILURES, type NetworkReadFailure } from '@homora/shared';

const sources = inventoryDeviceSources;

const reportSchema = z.object({
  attemptedAt: z.number().int().nonnegative(),
  failure: z.enum(NETWORK_READ_FAILURES).nullable(),
  reading: networkReadingSchema.nullable(),
});
type Report = z.output<typeof reportSchema>;
export type ReadingReport = NonNullable<Report['reading']>;

/** A value this version cannot read says nothing, rather than something wrong. */
function stored(text: string | null): Report | null {
  if (!text) return null;
  try {
    return reportSchema.parse(JSON.parse(text));
  } catch {
    return null;
  }
}

export function collectionView(text: string | null, now: number): DeviceCollection | null {
  const report = stored(text);
  if (!report) return null;
  const { reading } = report;
  const validity = 2 * DEVICE_LIMITS.collectionSeconds * 1000;
  return { ...report, current: reading !== null && now <= reading.observedAt + validity };
}

/** The consent and generation a collection starts from, or null when nothing may be asked. */
export function consentOf(db: DatabaseSync, connectionId: number) {
  const policy = syncDatabase(db)
    .select()
    .from(sources)
    .where(eq(sources.connectionId, connectionId))
    .get();
  return policy?.individual ? { generation: policy.generation } : null;
}

export const consentedConnections = (db: DatabaseSync) =>
  syncDatabase(db)
    .select({ id: sources.connectionId })
    .from(sources)
    .where(eq(sources.individual, true))
    .all()
    .map((row) => row.id);

/** Written only while the same consent still holds: a withdrawal during a read leaves no trace. */
function save(
  db: DatabaseSync,
  connectionId: number,
  generation: number,
  next: (previous: Report | null) => Report,
) {
  const same = and(
    eq(sources.connectionId, connectionId),
    eq(sources.generation, generation),
    eq(sources.individual, true),
  );
  const store = syncDatabase(db);
  const policy = store.select().from(sources).where(same).get();
  if (!policy) return;
  store
    .update(sources)
    .set({ collection: JSON.stringify(next(stored(policy.collection))) })
    .where(same)
    .run();
}

export const saveReading = (
  db: DatabaseSync,
  connectionId: number,
  generation: number,
  reading: ReadingReport,
) =>
  save(db, connectionId, generation, () => ({
    attemptedAt: reading.observedAt,
    failure: null,
    reading,
  }));

/** The last reading stays, with its own time, beside the reason the newer attempt gave nothing. */
export const saveFailure = (
  db: DatabaseSync,
  connectionId: number,
  generation: number,
  failure: NetworkReadFailure,
  attemptedAt: number,
) =>
  save(db, connectionId, generation, (previous) => ({
    attemptedAt,
    failure,
    reading: previous?.reading ?? null,
  }));
