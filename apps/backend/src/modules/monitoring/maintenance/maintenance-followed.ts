import type { DatabaseSync } from 'node:sqlite';
import { and, eq, gte } from 'drizzle-orm';
import type { MaintenanceFollowed } from '@homora/contracts';
import { serviceDependencies, serviceMaintenance, syncDatabase } from '@homora/db';
import { CHECK_INTERVAL_DEFAULT, potentialDependents } from '@homora/shared';
import { z } from 'zod';

const MAX_FOLLOWED = 50;
/** Readings that say nothing about the service itself, so they cannot confirm recovery. */
const NOT_A_MEASUREMENT = new Set(['maintenance', 'unchecked', 'destination-blocked']);

const reading = z.object({
  observedAt: z.number(),
  observation: z.string(),
});
const stored = z.object({
  status: z.enum(['available', 'unavailable', 'unknown']),
  reason: z.string(),
});

/** The first stored reading that is a real measurement, in the given direction from a time. */
function measurement(db: DatabaseSync, id: number, after: number | null, before: number | null) {
  const rows = db
    .prepare(
      `SELECT observed_at AS observedAt,observation FROM service_observation_history
       WHERE service_id=? AND (? IS NULL OR observed_at>=?) AND (? IS NULL OR observed_at<?)
       ORDER BY observed_at ${after === null ? 'DESC' : 'ASC'} LIMIT 200`,
    )
    .all(id, after, after, before, before);
  for (const row of z.array(reading).parse(rows)) {
    let parsed: z.ZodSafeParseResult<z.infer<typeof stored>>;
    try {
      parsed = stored.safeParse(JSON.parse(row.observation) as unknown);
    } catch {
      continue;
    }
    if (!parsed.success) continue;
    const { status, reason } = parsed.data;
    if (status !== 'unknown' && !NOT_A_MEASUREMENT.has(reason))
      return { status, observedAt: new Date(row.observedAt).toISOString() };
  }
  return null;
}

/**
 * Dependents recorded by hand, tracked after a window: the state before it, the first measurement
 * after it ended, and what is still pending. It is derived from stored history, so a reload gives
 * the same answer, and a reading from before the window ended never confirms recovery.
 */
export function followedRecovery(
  db: DatabaseSync,
  serviceId: number,
  windowId: number,
  now = Date.now(),
): MaintenanceFollowed | null {
  const orm = syncDatabase(db);
  const window = orm
    .select({ startsAt: serviceMaintenance.startsAt, endsAt: serviceMaintenance.endsAt })
    .from(serviceMaintenance)
    .where(
      and(
        eq(serviceMaintenance.id, windowId),
        eq(serviceMaintenance.serviceId, serviceId),
        gte(serviceMaintenance.endsAt, now - 30 * 86_400_000),
      ),
    )
    .get();
  if (!window) return null;
  const edges = orm.select().from(serviceDependencies).all();
  const { paths } = potentialDependents([serviceId], edges);
  const names = new Map(
    db
      .prepare('SELECT id,name,check_interval AS interval FROM monitors')
      .all()
      .map((row) => [Number(row.id), { name: String(row.name), interval: Number(row.interval) }]),
  );
  const ended = window.endsAt <= now;
  const items = paths.slice(0, MAX_FOLLOWED).flatMap((path) => {
    const id = path.at(-1)!;
    const monitor = names.get(id);
    if (!monitor) return [];
    const intervalSeconds = monitor.interval > 0 ? monitor.interval : CHECK_INTERVAL_DEFAULT;
    const dueAt = window.endsAt + intervalSeconds * 2_000;
    const baseline = measurement(db, id, null, window.startsAt);
    const first = ended ? measurement(db, id, window.endsAt, null) : null;
    const state = first
      ? first.status === 'available'
        ? ('recovered' as const)
        : ('failing' as const)
      : ended && now > dueAt
        ? ('no-reading' as const)
        : ('waiting' as const);
    return [
      {
        id,
        name: monitor.name,
        depth: path.length - 1,
        baseline,
        first,
        state,
        dueBy: ended && !first && state === 'waiting' ? new Date(dueAt).toISOString() : null,
      },
    ];
  });
  return {
    hypothesis: true,
    evaluatedAt: new Date(now).toISOString(),
    truncated: paths.length > MAX_FOLLOWED,
    items,
  };
}
