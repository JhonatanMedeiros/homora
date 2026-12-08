import type { DatabaseSync } from 'node:sqlite';
import { asc, desc, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { capacityRules, capacitySamples, capacitySeries, syncDatabase } from '@homora/db';
import {
  DEVICE_CAPACITY_LIMIT,
  type DeviceCapacity,
  type DeviceCapacityItem,
} from '@homora/device-contract';
import { capacityFreshness } from './thresholds.js';
import { capacityMaintenance } from './maintenance.js';

const level = z.object({ severity: z.enum(['normal', 'attention', 'critical']) }).passthrough();
const metric = z.enum(['cpu', 'memory', 'disk']);

const rank = (item: DeviceCapacityItem) =>
  item.freshness === 'fresh'
    ? item.severity === 'critical'
      ? 0
      : item.severity === 'attention'
        ? 1
        : 3
    : 2;

function ruleSeverity(
  db: ReturnType<typeof syncDatabase>,
  seriesId: string,
): DeviceCapacityItem['severity'] {
  const rule = db
    .select({ state: capacityRules.state, enabled: capacityRules.enabled })
    .from(capacityRules)
    .where(eq(capacityRules.seriesId, seriesId))
    .get();
  if (!rule?.enabled) return null;
  try {
    const parsed = level.safeParse(JSON.parse(rule.state));
    return parsed.success ? parsed.data.severity : null;
  } catch {
    return null;
  }
}

function project(
  db: ReturnType<typeof syncDatabase>,
  sqlite: DatabaseSync,
  row: typeof capacitySeries.$inferSelect,
  now: number,
): DeviceCapacityItem[] {
  const kind = metric.safeParse(row.metric);
  if (!kind.success) return [];
  const last = db
    .select({
      at: capacitySamples.observedAt,
      used: capacitySamples.used,
      total: capacitySamples.total,
    })
    .from(capacitySamples)
    .where(eq(capacitySamples.seriesId, row.id))
    .orderBy(desc(capacitySamples.observedAt))
    .limit(1)
    .get();
  const severity = ruleSeverity(db, row.id);
  const percent =
    last && last.total > 0 && Number.isFinite((last.used / last.total) * 100)
      ? (last.used / last.total) * 100
      : null;
  const maintenance = capacityMaintenance(sqlite, row.maintenanceServiceId, null, now, now);
  return [
    {
      id: row.id,
      name: row.resourceName,
      metric: kind.data,
      freshness:
        row.lastAttemptStatus === 'unavailable'
          ? 'unavailable'
          : capacityFreshness(last?.at ?? null, now, row.intervalMs),
      severity,
      ...(maintenance.kind === 'active' || maintenance.kind === 'missing'
        ? { maintenance: maintenance.kind }
        : {}),
      percent,
      observedAt: last ? new Date(last.at).toISOString() : null,
    },
  ];
}

/** Device status contains only bounded, explicitly projected readings. */
export function deviceCapacity(sqlite: DatabaseSync, now = Date.now()): DeviceCapacity {
  const db = syncDatabase(sqlite);
  const rows = db
    .select()
    .from(capacitySeries)
    .where(isNull(capacitySeries.retiredAt))
    .orderBy(asc(capacitySeries.id))
    .limit(500)
    .all();
  const items = rows.flatMap((row) => project(db, sqlite, row, now));
  // The array was built in this function.
  items.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  return {
    items: items.slice(0, DEVICE_CAPACITY_LIMIT),
    truncated: items.length > DEVICE_CAPACITY_LIMIT,
  };
}
