import type { DatabaseSync } from 'node:sqlite';
import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { capacitySeries, dockerPushSources, integrationInstances, syncDatabase } from '@homora/db';
import { inventoryReading } from '../inventory.js';
import { maintainCapacity } from '../storage/index.js';
import { retireCapacitySource } from '../source-lifecycle.js';
import { createCapacityStore } from '../storage/index.js';

type Series = typeof capacitySeries.$inferSelect;
export type CollectorCycle = {
  sqlite: DatabaseSync;
  readInventory: (id: number) => Promise<unknown>;
  clock: () => number;
  stopped: () => boolean;
  attempted: Map<string, number>;
};
const response = z.object({ data: z.unknown(), checkedAt: z.iso.datetime() });

function removeMissingSources(context: CollectorCycle, all: Series[]): Series[] {
  const db = syncDatabase(context.sqlite);
  const agents = new Set(
    db
      .select({ id: dockerPushSources.id })
      .from(dockerPushSources)
      .where(eq(dockerPushSources.revoked, false))
      .all()
      .map((row) => row.id),
  );
  const integrations = new Set(
    db
      .select({ id: integrationInstances.id })
      .from(integrationInstances)
      .all()
      .map((row) => String(row.id)),
  );
  const missing = new Set(
    all
      .filter(
        (series) =>
          series.retiredAt === null &&
          ((series.sourceKind === 'agent' && !agents.has(series.sourceId)) ||
            (series.sourceKind === 'integration-host' && !integrations.has(series.sourceId))),
      )
      .map((series) => `${series.sourceKind}:${series.sourceId}`),
  );
  for (const source of missing) {
    const [kind, id] = source.split(':');
    if ((kind === 'agent' || kind === 'integration-host') && id)
      retireCapacitySource(context.sqlite, kind, id, 'source-removed', context.clock());
  }
  return missing.size > 0 ? db.select().from(capacitySeries).all() : all;
}

function groupDueSeries(context: CollectorCycle, all: Series[]): Map<string, Series[]> {
  const activeIds = new Set(all.map((series) => series.id));
  for (const id of context.attempted.keys()) if (!activeIds.has(id)) context.attempted.delete(id);
  const groups = new Map<string, Series[]>();
  for (const series of all) {
    if (
      series.retiredAt !== null ||
      series.sourceKind !== 'integration-host' ||
      context.clock() - (context.attempted.get(series.id) ?? -Infinity) < series.intervalMs
    )
      continue;
    const group = groups.get(series.sourceId) ?? [];
    group.push(series);
    groups.set(series.sourceId, group);
    context.attempted.set(series.id, context.clock());
  }
  return groups;
}

async function readSource(context: CollectorCycle, sourceId: string) {
  try {
    const id = Number(sourceId);
    if (!Number.isSafeInteger(id) || id < 1 || String(id) !== sourceId) return null;
    const parsed = response.safeParse(await context.readInventory(id));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function storeReadings(
  context: CollectorCycle,
  seriesList: Series[],
  answer: z.infer<typeof response> | null,
) {
  const db = syncDatabase(context.sqlite);
  const store = createCapacityStore(context.sqlite);
  const receivedAt = context.clock();
  const observedAt = answer ? Date.parse(answer.checkedAt) : receivedAt;
  for (const series of seriesList) {
    const stillActive = db
      .select({ id: capacitySeries.id })
      .from(capacitySeries)
      .where(and(eq(capacitySeries.id, series.id), isNull(capacitySeries.retiredAt)))
      .get();
    if (!stillActive) continue;
    const reading = answer
      ? inventoryReading(answer.data, series.resourceKey, series.metric)
      : null;
    if (!reading || observedAt > receivedAt || receivedAt - observedAt > 2 * series.intervalMs)
      store.markUnavailable(series.id, receivedAt);
    else store.observe(series.id, { observedAt, receivedAt, ...reading });
  }
}

async function collectGroups(context: CollectorCycle, groups: Map<string, Series[]>) {
  const pending = [...groups.entries()];
  async function nextGroup(): Promise<void> {
    const group = pending.shift();
    if (!group || context.stopped()) return;
    const answer = await readSource(context, group[0]);
    if (!context.stopped()) storeReadings(context, group[1], answer);
    return nextGroup();
  }
  const results = await Promise.allSettled(
    Array.from({ length: Math.min(4, pending.length) }, () => nextGroup()),
  );
  const failure = results.find((result) => result.status === 'rejected');
  if (failure?.status === 'rejected') throw failure.reason;
}

/** A cycle reconciles selected sources, bounds inventory reads and advances retention. */
export async function collectCapacityCycle(context: CollectorCycle) {
  const db = syncDatabase(context.sqlite);
  const all = removeMissingSources(context, db.select().from(capacitySeries).all());
  await collectGroups(context, groupDueSeries(context, all));
  if (!context.stopped())
    for (const series of all) maintainCapacity(context.sqlite, series.id, context.clock(), 2);
}
