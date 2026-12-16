import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { and, desc, eq, gte, lte } from 'drizzle-orm';
import {
  capacityMaintenanceEvents,
  capacityRules,
  capacitySamples,
  capacitySeries,
  syncDatabase,
  type SyncDatabase,
} from '@homora/db';
import { capacityTransaction } from './transaction.js';
import { recordCapacityTransition } from '../incidents.js';
import { policySchema, stateSchema } from './store-validation.js';
import { capacityMaintenance, evaluateSuppressed } from '../maintenance.js';
import { evaluateCapacity, type CapacityPolicy, type CapacityState } from '../thresholds.js';

type Point = { observedAt: number; receivedAt: number; used: number; total: number };
type Series = typeof capacitySeries.$inferSelect;
type Rule = typeof capacityRules.$inferSelect;
function validate(point: Point) {
  if (
    !Number.isSafeInteger(point.observedAt) ||
    !Number.isSafeInteger(point.receivedAt) ||
    point.observedAt < 0 ||
    point.observedAt > point.receivedAt ||
    !Number.isFinite(point.used) ||
    point.used < 0 ||
    !Number.isFinite(point.total) ||
    point.total <= 0 ||
    !Number.isFinite(point.used / point.total)
  )
    throw new Error('Invalid capacity observation');
}
function suppress(
  db: SyncDatabase,
  seriesId: string,
  rule: Rule,
  state: CapacityState,
  policy: CapacityPolicy,
  windowId: number,
  reading: { at: number; value: number },
) {
  const result = evaluateSuppressed(policy, state, rule.maintenanceState, windowId, reading);
  db.update(capacityRules)
    .set({ state: JSON.stringify(result.confirmed), maintenanceState: result.shadow })
    .where(eq(capacityRules.seriesId, seriesId))
    .run();
  if (result.transition)
    db.insert(capacityMaintenanceEvents)
      .values({
        id: randomUUID(),
        seriesId,
        windowId,
        observedAt: reading.at,
        previousSeverity: result.transition.previous,
        severity: result.transition.next,
        value: reading.value,
      })
      .run();
}
function evaluateRule(
  sqlite: DatabaseSync,
  series: Series,
  rule: Rule,
  state: CapacityState,
  point: Point,
) {
  const db = syncDatabase(sqlite);
  const policy = policySchema.parse(JSON.parse(rule.policy));
  const reading = { at: point.observedAt, value: (point.used / point.total) * 100 };
  const maintenance = capacityMaintenance(
    sqlite,
    series.maintenanceServiceId,
    state.lastAt,
    point.observedAt,
    point.receivedAt,
  );
  if (maintenance.kind !== 'inactive') {
    suppress(db, series.id, rule, state, policy, maintenance.windowId, reading);
    return;
  }
  const startingState =
    maintenance.crossed || rule.maintenanceState
      ? { ...state, pending: null, lastAt: null }
      : state;
  const next = evaluateCapacity(policy, startingState, reading);
  db.update(capacityRules)
    .set({ state: JSON.stringify(next), maintenanceState: null })
    .where(eq(capacityRules.seriesId, series.id))
    .run();
  if (next.severity !== state.severity)
    recordCapacityTransition(sqlite, series.id, rule.revision, state, next, point, policy);
}
function recordObservation(sqlite: DatabaseSync, seriesId: string, point: Point) {
  const db = syncDatabase(sqlite);
  const series = db.select().from(capacitySeries).where(eq(capacitySeries.id, seriesId)).get();
  if (!series || series.retiredAt !== null) throw new Error('Invalid capacity series');
  if (series.lastAttemptAt !== null && point.observedAt <= series.lastAttemptAt) return false;
  if (
    point.receivedAt - point.observedAt > series.intervalMs * 2 ||
    (series.hourlyThrough !== null && point.observedAt < series.hourlyThrough)
  )
    throw new Error('Capacity observation too old');
  const latest = db
    .select()
    .from(capacitySamples)
    .where(eq(capacitySamples.seriesId, seriesId))
    .orderBy(desc(capacitySamples.observedAt))
    .limit(1)
    .get();
  if (
    latest &&
    Math.floor(point.observedAt / series.intervalMs) <=
      Math.floor(latest.observedAt / series.intervalMs)
  )
    return false;
  const rule = db.select().from(capacityRules).where(eq(capacityRules.seriesId, seriesId)).get();
  const state = rule?.enabled ? stateSchema.parse(JSON.parse(rule.state)) : null;
  if (state?.lastAt !== null && state?.lastAt !== undefined && point.observedAt <= state.lastAt)
    return false;
  db.insert(capacitySamples)
    .values({ seriesId, ...point })
    .run();
  db.update(capacitySeries)
    .set({ lastAttemptAt: point.observedAt, lastAttemptStatus: 'valid' })
    .where(eq(capacitySeries.id, seriesId))
    .run();
  if (rule?.enabled && state) evaluateRule(sqlite, series, rule, state, point);
  return true;
}
export function observeCapacity(sqlite: DatabaseSync, seriesId: string, point: Point) {
  validate(point);
  return capacityTransaction(sqlite, () => recordObservation(sqlite, seriesId, point));
}
export function markCapacityUnavailable(sqlite: DatabaseSync, seriesId: string, at: number) {
  if (!Number.isSafeInteger(at) || at < 0) throw new Error('Invalid time');
  const db = syncDatabase(sqlite);
  return capacityTransaction(sqlite, () => {
    const series = db.select().from(capacitySeries).where(eq(capacitySeries.id, seriesId)).get();
    if (
      !series ||
      series.retiredAt !== null ||
      (series.lastAttemptAt !== null && at <= series.lastAttemptAt)
    )
      return;
    db.update(capacitySeries)
      .set({ lastAttemptAt: at, lastAttemptStatus: 'unavailable' })
      .where(eq(capacitySeries.id, seriesId))
      .run();
    const rule = db.select().from(capacityRules).where(eq(capacityRules.seriesId, seriesId)).get();
    if (!rule?.enabled) return;
    const state = stateSchema.parse(JSON.parse(rule.state));
    if (state.lastAt !== null && at <= state.lastAt) return;
    const next = evaluateCapacity(policySchema.parse(JSON.parse(rule.policy)), state, {
      at,
      value: null,
    });
    db.update(capacityRules)
      .set({ state: JSON.stringify(next), maintenanceState: null })
      .where(eq(capacityRules.seriesId, seriesId))
      .run();
  });
}
export function capacityHistory(
  sqlite: DatabaseSync,
  seriesId: string,
  from: number,
  to: number,
  limit = 1000,
) {
  if (
    !Number.isSafeInteger(from) ||
    !Number.isSafeInteger(to) ||
    from < 0 ||
    to < from ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 1001
  )
    throw new Error('Invalid capacity history range');
  return syncDatabase(sqlite)
    .select()
    .from(capacitySamples)
    .where(
      and(
        eq(capacitySamples.seriesId, seriesId),
        gte(capacitySamples.observedAt, from),
        lte(capacitySamples.observedAt, to),
      ),
    )
    .orderBy(desc(capacitySamples.observedAt))
    .limit(limit)
    .all();
}
