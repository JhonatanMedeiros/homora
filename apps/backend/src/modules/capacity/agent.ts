import { createHash } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { capacitySeries, dockerPushSources, syncDatabase } from '@homora/db';
import { AGENT_CAPACITY_MAX_READINGS, AGENT_CAPACITY_VERSION } from '@homora/shared';
import { createCapacityStore } from './storage/index.js';
import { capacityTransaction } from './storage/index.js';

const reading = z
  .object({
    key: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,63}$/u),
    metric: z.enum(['cpu', 'memory', 'disk']),
    used: z.number().finite().min(0).max(Number.MAX_SAFE_INTEGER),
    total: z.number().finite().positive().max(Number.MAX_SAFE_INTEGER),
  })
  .strict();
const report = z
  .object({
    version: z.literal(AGENT_CAPACITY_VERSION),
    observedAt: z.number().int().safe().nonnegative(),
    intervalMs: z
      .number()
      .int()
      .min(60_000)
      .max(3_600_000)
      .refine((value) => 3_600_000 % value === 0),
    readings: z.array(reading).max(AGENT_CAPACITY_MAX_READINGS),
  })
  .strict()
  .refine(
    ({ readings }) => new Set(readings.map((r) => `${r.key}:${r.metric}`)).size === readings.length,
  );

type AgentReport = z.infer<typeof report>;
function recordAgentReadings(
  sqlite: DatabaseSync,
  sourceId: string,
  data: AgentReport,
  now: number,
) {
  const db = syncDatabase(sqlite);
  const selected = db
    .select()
    .from(capacitySeries)
    .where(
      and(
        eq(capacitySeries.sourceKind, 'agent'),
        eq(capacitySeries.sourceId, sourceId),
        isNull(capacitySeries.retiredAt),
      ),
    )
    .all();
  if (selected.length === 0) return 'disabled' as const;
  const store = createCapacityStore(sqlite);
  for (const series of selected) {
    if (series.intervalMs !== data.intervalMs) {
      store.markUnavailable(series.id, data.observedAt);
      continue;
    }
    const metric = data.readings.find(
      (item) => item.key === series.resourceKey && item.metric === series.metric,
    );
    if (!metric) {
      store.markUnavailable(series.id, data.observedAt);
      continue;
    }
    store.observe(series.id, {
      observedAt: data.observedAt,
      receivedAt: now,
      used: metric.used,
      total: metric.total,
    });
  }
  return 'ok' as const;
}

/** A push token can publish only series explicitly configured for its own active source. */
export function ingestAgentCapacity(
  sqlite: DatabaseSync,
  token: string,
  input: unknown,
  now: number,
) {
  if (!/^[a-f0-9]{64}$/u.test(token)) return 'unauthorized' as const;
  const db = syncDatabase(sqlite);
  const hash = createHash('sha256').update(token).digest('hex');
  const source = db
    .select({ id: dockerPushSources.id })
    .from(dockerPushSources)
    .where(and(eq(dockerPushSources.tokenHash, hash), eq(dockerPushSources.revoked, false)))
    .get();
  if (!source) return 'unauthorized' as const;
  const parsed = report.safeParse(input);
  if (
    !parsed.success ||
    !Number.isSafeInteger(now) ||
    parsed.data.observedAt > now ||
    now - parsed.data.observedAt > parsed.data.intervalMs * 2
  )
    return 'invalid' as const;
  return capacityTransaction(sqlite, () => {
    const current = db
      .select({ id: dockerPushSources.id })
      .from(dockerPushSources)
      .where(
        and(
          eq(dockerPushSources.id, source.id),
          eq(dockerPushSources.tokenHash, hash),
          eq(dockerPushSources.revoked, false),
        ),
      )
      .get();
    if (!current) return 'unauthorized' as const;
    return recordAgentReadings(sqlite, source.id, parsed.data, now);
  });
}
