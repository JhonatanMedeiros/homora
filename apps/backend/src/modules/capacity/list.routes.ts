import type { FastifyInstance } from 'fastify';
import { desc, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { capacityRules, capacitySamples, capacitySeries } from '@homora/db';
import { capacity, capacityPolicySchema } from '@homora/contracts';
import { registerRoute } from '../../core/http/index.js';
import { capacityFreshness } from './thresholds.js';
import { capacityMaintenance } from './maintenance.js';
import type { createCapacityRouteContext } from './route-context.js';

const savedState = z
  .object({ severity: z.enum(['normal', 'attention', 'critical']) })
  .passthrough();
type Context = ReturnType<typeof createCapacityRouteContext>;
type Series = typeof capacitySeries.$inferSelect;
function readRule(context: Context, id: string) {
  const { db } = context;
  const rule = db.select().from(capacityRules).where(eq(capacityRules.seriesId, id)).get();
  let policy: z.infer<typeof capacityPolicySchema> | null = null;
  let severity: 'normal' | 'attention' | 'critical' | null = null;
  if (rule)
    try {
      const p = capacityPolicySchema.safeParse(JSON.parse(rule.policy));
      const s = savedState.safeParse(JSON.parse(rule.state));
      if (p.success && s.success) {
        policy = p.data;
        severity = rule.enabled ? s.data.severity : null;
      }
    } catch {
      /* Corrupt stored configuration is unavailable, never healthy. */
    }
  return { policy, severity, enabled: Boolean(rule?.enabled && policy) };
}
function projectSeries(context: Context, row: Series) {
  const { db, sqlite } = context;
  const last =
    db
      .select({
        observedAt: capacitySamples.observedAt,
        receivedAt: capacitySamples.receivedAt,
        used: capacitySamples.used,
        total: capacitySamples.total,
      })
      .from(capacitySamples)
      .where(eq(capacitySamples.seriesId, row.id))
      .orderBy(desc(capacitySamples.observedAt))
      .limit(1)
      .get() ?? null;
  const { policy, severity, enabled } = readRule(context, row.id);
  const now = Date.now();
  const maintenance = capacityMaintenance(sqlite, row.maintenanceServiceId, null, now, now);
  return {
    id: row.id,
    sourceKind: z.enum(['agent', 'integration-host']).parse(row.sourceKind),
    sourceId: row.sourceId,
    resourceKey: row.resourceKey,
    resourceName: row.resourceName,
    metric: z.enum(['cpu', 'memory', 'disk']).parse(row.metric),
    unit: z.enum(['fraction', 'bytes']).parse(row.unit),
    intervalMs: row.intervalMs,
    freshness:
      row.lastAttemptStatus === 'unavailable'
        ? ('unavailable' as const)
        : capacityFreshness(last?.observedAt ?? null, Date.now(), row.intervalMs),
    lastAttemptAt: row.lastAttemptAt,
    severity,
    last,
    policy,
    ruleEnabled: enabled,
    maintenanceServiceId: row.maintenanceServiceId,
    maintenanceStatus:
      row.maintenanceServiceId === null ? ('unconfigured' as const) : maintenance.kind,
  };
}
export function registerCapacityListRoutes(app: FastifyInstance, context: Context) {
  registerRoute(app, capacity.list, () => {
    const rows = context.db
      .select()
      .from(capacitySeries)
      .where(isNull(capacitySeries.retiredAt))
      .limit(500)
      .all();
    return { series: rows.map((row) => projectSeries(context, row)) };
  });
}
