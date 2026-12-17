import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { eq, isNull } from 'drizzle-orm';
import {
  capacityImports,
  capacityRules,
  capacitySeries,
  dockerPushSources,
  integrationInstances,
  syncDatabase,
  type SyncDatabase,
} from '@homora/db';
import { capacityPolicySchema, portableCapacitySchema } from '@homora/contracts';
import type { ImportIssue, PortableCapacity } from '@homora/shared';
import { capacityTransaction } from './storage/index.js';

const MAX_DRAFTS = 500;
type Series = typeof capacitySeries.$inferSelect;
function sourceOf(db: SyncDatabase, row: Series) {
  if (row.sourceKind === 'agent') {
    const source = db
      .select({ name: dockerPushSources.name })
      .from(dockerPushSources)
      .where(eq(dockerPushSources.id, row.sourceId))
      .get();
    return source ? { kind: 'agent' as const, name: source.name } : null;
  }
  const source = db
    .select({ name: integrationInstances.name, type: integrationInstances.type })
    .from(integrationInstances)
    .where(eq(integrationInstances.id, Number(row.sourceId)))
    .get();
  return source ? { kind: 'integration-host' as const, ...source } : null;
}
function portableSeries(db: SyncDatabase, row: Series): PortableCapacity[] {
  const source = sourceOf(db, row);
  if (!source) return [];
  const rule = db
    .select({ policy: capacityRules.policy })
    .from(capacityRules)
    .where(eq(capacityRules.seriesId, row.id))
    .get();
  let policy: PortableCapacity['policy'] = null;
  if (rule)
    try {
      const parsed = capacityPolicySchema.safeParse(JSON.parse(rule.policy));
      if (parsed.success) policy = parsed.data;
    } catch {
      return [];
    }
  const result = portableCapacitySchema.safeParse({
    source,
    resourceKey: row.resourceKey,
    resourceName: row.resourceName,
    metric: row.metric,
    intervalMs: row.intervalMs,
    policy,
  });
  return result.success ? [result.data] : [];
}
function read(db: SyncDatabase): PortableCapacity[] | undefined {
  const drafts = db
    .select()
    .from(capacityImports)
    .all()
    .flatMap((row) => {
      try {
        const parsed = portableCapacitySchema.safeParse(JSON.parse(row.payload));
        return parsed.success ? [parsed.data] : [];
      } catch {
        return [];
      }
    });
  const active = db
    .select()
    .from(capacitySeries)
    .where(isNull(capacitySeries.retiredAt))
    .all()
    .flatMap((row) => portableSeries(db, row));
  const items = [...drafts, ...active];
  return items.length > 0 ? items : undefined;
}
function inspect(
  db: SyncDatabase,
  items: readonly PortableCapacity[],
): { accepted: PortableCapacity[]; issues: ImportIssue[] } {
  const existing = new Set(
    db
      .select({ payload: capacityImports.payload })
      .from(capacityImports)
      .all()
      .map((row) => row.payload),
  );
  const accepted: PortableCapacity[] = [];
  const issues: ImportIssue[] = [];
  for (const [index, item] of items.entries()) {
    const payload = JSON.stringify(item);
    if (existing.has(payload)) {
      issues.push({ path: `capacity[${index}]`, code: 'capacity-duplicate', severity: 'warning' });
      continue;
    }
    if (existing.size >= MAX_DRAFTS) {
      issues.push({ path: `capacity[${index}]`, code: 'capacity-limit', severity: 'warning' });
      continue;
    }
    existing.add(payload);
    accepted.push(item);
  }
  return { accepted, issues };
}
function apply(db: SyncDatabase, items: readonly PortableCapacity[], now: number) {
  const { accepted, issues } = inspect(db, items);
  let added = 0;
  for (const item of accepted)
    added += Number(
      db
        .insert(capacityImports)
        .values({ id: randomUUID(), payload: JSON.stringify(item), createdAt: now })
        .onConflictDoNothing()
        .run().changes,
    );
  return { issues, added };
}
/** Configuration only: no local ids, readings, incidents, paths or credentials. */
export function createCapacityTransfer(sqlite: DatabaseSync) {
  const db = syncDatabase(sqlite);
  return {
    read: () => read(db),
    inspect: (items: readonly PortableCapacity[]) => inspect(db, items),
    apply: (items: readonly PortableCapacity[], now: number) => apply(db, items, now),
    transaction: <T>(work: () => T) => capacityTransaction(sqlite, work),
  };
}
