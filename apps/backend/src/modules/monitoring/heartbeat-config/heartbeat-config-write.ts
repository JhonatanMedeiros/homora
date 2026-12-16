import type { DatabaseSync } from 'node:sqlite';
import { eq } from 'drizzle-orm';
import { heartbeats, monitors, syncDatabase } from '@homora/db';
import { heartbeatInputSchema, type HeartbeatInput } from '@homora/contracts';
import { heartbeatTokenHash, makeHeartbeatToken } from '../heartbeat-runtime/index.js';
import { heartbeatTransaction } from '../heartbeat-runtime/index.js';
import { checkedHeartbeatNext } from './heartbeat-config-schedule.js';
import { findHeartbeat, validateHeartbeatService } from './heartbeat-config-read.js';
import { heartbeatDetails } from '../heartbeat-views/index.js';
import { bumpConfigVersion } from '../../../core/config-version.js';

export function createHeartbeat(db: DatabaseSync, raw: HeartbeatInput, clock: () => number) {
  const input = heartbeatInputSchema.parse(raw);
  const token = makeHeartbeatToken();
  return heartbeatTransaction(db, () => {
    const orm = syncDatabase(db);
    validateHeartbeatService(db, input.serviceId);
    const now = clock();
    const nextAt = checkedHeartbeatNext(input.schedule, now);
    const monitor = orm
      .insert(monitors)
      .values({ name: input.name, checkType: 'heartbeat', isPublic: input.isPublic })
      .returning()
      .get();
    const row = orm
      .insert(heartbeats)
      .values({
        monitorId: monitor.id,
        serviceId: input.serviceId ?? null,
        schedule: JSON.stringify(input.schedule),
        timezone: input.schedule.kind === 'interval' ? 'UTC' : input.schedule.timezone,
        toleranceMs: input.toleranceMs,
        maxRuntimeMs: input.maxRuntimeMs,
        tokenHash: heartbeatTokenHash(token),
        activatedAt: now,
        evaluatedAt: now,
        nextAt,
      })
      .returning()
      .get();
    bumpConfigVersion(db);
    return { heartbeat: heartbeatDetails(db, row), token };
  });
}

export function updateHeartbeat(
  db: DatabaseSync,
  id: number,
  raw: HeartbeatInput,
  clock: () => number,
) {
  const input = heartbeatInputSchema.parse(raw);
  return heartbeatTransaction(db, () => {
    const orm = syncDatabase(db);
    const row = findHeartbeat(db, id);
    if (!row) return null;
    validateHeartbeatService(db, input.serviceId);
    const now = clock();
    const schedule = JSON.stringify(input.schedule);
    const nextAt = checkedHeartbeatNext(input.schedule, now);
    const changed =
      schedule !== row.schedule ||
      input.toleranceMs !== row.toleranceMs ||
      input.maxRuntimeMs !== row.maxRuntimeMs;
    orm
      .update(monitors)
      .set({ name: input.name, isPublic: input.isPublic })
      .where(eq(monitors.id, id))
      .run();
    const updated = orm
      .update(heartbeats)
      .set({
        schedule,
        serviceId: input.serviceId === undefined ? row.serviceId : input.serviceId,
        timezone: input.schedule.kind === 'interval' ? 'UTC' : input.schedule.timezone,
        toleranceMs: input.toleranceMs,
        maxRuntimeMs: input.maxRuntimeMs,
        ...(changed
          ? {
              generation: row.generation + 1,
              activatedAt: row.enabled ? now : row.activatedAt,
              evaluatedAt: now,
              nextAt,
              lastScheduledAt: null,
            }
          : {}),
      })
      .where(eq(heartbeats.monitorId, id))
      .returning()
      .get();
    bumpConfigVersion(db);
    return heartbeatDetails(db, updated);
  });
}
