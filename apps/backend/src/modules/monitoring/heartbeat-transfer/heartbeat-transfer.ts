import type { DatabaseSync } from 'node:sqlite';
import { and, eq } from 'drizzle-orm';
import { heartbeats, monitors, services, syncDatabase } from '@homora/db';
import { nextHeartbeatOccurrence } from '@homora/shared';
import type { PortableHeartbeat } from '@homora/contracts';

export function heartbeatTransferNames(db: DatabaseSync): string[] {
  return syncDatabase(db)
    .select({ name: monitors.name })
    .from(heartbeats)
    .innerJoin(monitors, eq(monitors.id, heartbeats.monitorId))
    .all()
    .map((row) => row.name);
}

/** Called within the import transaction. Imported jobs need a token before they can run. */
export function importHeartbeats(
  db: DatabaseSync,
  items: readonly PortableHeartbeat[],
  plan: readonly { status: 'new' | 'duplicate' }[],
  now: number,
): number {
  const orm = syncDatabase(db);
  let created = 0;
  items.forEach((item, index) => {
    if (plan[index]?.status !== 'new') return;
    const nextAt = nextHeartbeatOccurrence(item.schedule, now);
    const matches = item.service
      ? orm
          .select({ id: services.id })
          .from(services)
          .where(
            and(eq(services.category, item.service.category), eq(services.url, item.service.url)),
          )
          .limit(2)
          .all()
      : [];
    const serviceId = matches.length === 1 ? matches[0].id : null;
    const monitor = orm
      .insert(monitors)
      .values({ name: item.name, checkType: 'heartbeat' })
      .returning()
      .get();
    orm
      .insert(heartbeats)
      .values({
        monitorId: monitor.id,
        serviceId,
        schedule: JSON.stringify(item.schedule),
        timezone: item.schedule.kind === 'interval' ? 'UTC' : item.schedule.timezone,
        toleranceMs: item.toleranceMs,
        maxRuntimeMs: item.maxRuntimeMs,
        tokenHash: '',
        enabled: false,
        activatedAt: now,
        evaluatedAt: now,
        nextAt,
      })
      .run();
    created++;
  });
  return created;
}
