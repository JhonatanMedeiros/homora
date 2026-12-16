import type { DatabaseSync } from 'node:sqlite';
import { eq } from 'drizzle-orm';
import { heartbeatOccurrences, heartbeats, syncDatabase } from '@homora/db';
import { heartbeatScheduleSchema } from '@homora/contracts';
import { nextHeartbeatOccurrence } from '../heartbeat-scheduling/index.js';

type Configuration = typeof heartbeats.$inferSelect;
const BATCH_SIZE = 500;

/** Materialize windows as soon as their acceptance begins, including overlapping windows. */
export function materializeHeartbeatOccurrences(
  db: DatabaseSync,
  config: Configuration,
  now: number,
) {
  const schedule = heartbeatScheduleSchema.parse(JSON.parse(config.schedule));
  const orm = syncDatabase(db);
  let nextAt = config.nextAt;
  let previous = config.lastScheduledAt;
  let count = 0;
  while (count < BATCH_SIZE) {
    const acceptsFrom =
      previous === null ? config.activatedAt : previous + Math.ceil((nextAt - previous) / 2);
    if (acceptsFrom > now) break;
    orm
      .insert(heartbeatOccurrences)
      .values({
        monitorId: config.monitorId,
        generation: config.generation,
        scheduledAt: nextAt,
        acceptsFrom,
        deadline: nextAt + config.toleranceMs,
      })
      .onConflictDoNothing()
      .run();
    previous = nextAt;
    nextAt = nextHeartbeatOccurrence(schedule, nextAt);
    count++;
  }
  orm
    .update(heartbeats)
    .set({ nextAt, lastScheduledAt: previous })
    .where(eq(heartbeats.monitorId, config.monitorId))
    .run();
  const nextStart =
    previous === null ? config.activatedAt : previous + Math.ceil((nextAt - previous) / 2);
  return { caughtUp: nextStart > now, created: count };
}
