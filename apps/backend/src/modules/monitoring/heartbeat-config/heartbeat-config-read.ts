import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { and, asc, desc, eq, lt } from 'drizzle-orm';
import { heartbeatEvents, heartbeats, monitors, services, syncDatabase } from '@homora/db';
import { heartbeatScheduleSchema } from '@homora/contracts';
import { heartbeatDetails } from '../heartbeat-views/index.js';
import { InputError } from '../../../core/http/index.js';

export function findHeartbeat(db: DatabaseSync, id: number) {
  return syncDatabase(db).select().from(heartbeats).where(eq(heartbeats.monitorId, id)).get();
}

export function listHeartbeats(db: DatabaseSync) {
  return syncDatabase(db)
    .select()
    .from(heartbeats)
    .orderBy(asc(heartbeats.monitorId))
    .all()
    .map((row) => heartbeatDetails(db, row));
}

export function getHeartbeat(db: DatabaseSync, id: number) {
  const row = findHeartbeat(db, id);
  return row ? heartbeatDetails(db, row) : null;
}

export function exportHeartbeats(db: DatabaseSync) {
  const orm = syncDatabase(db);
  return orm
    .select()
    .from(heartbeats)
    .orderBy(asc(heartbeats.monitorId))
    .all()
    .map((row) => {
      const monitor = orm
        .select({ name: monitors.name })
        .from(monitors)
        .where(eq(monitors.id, row.monitorId))
        .get();
      if (!monitor) throw new Error('Heartbeat monitor missing');
      const service =
        row.serviceId === null
          ? undefined
          : orm
              .select({ category: services.category, url: services.url })
              .from(services)
              .where(eq(services.id, row.serviceId))
              .get();
      const result = {
        name: monitor.name,
        schedule: heartbeatScheduleSchema.parse(JSON.parse(row.schedule)),
        toleranceMs: row.toleranceMs,
        maxRuntimeMs: row.maxRuntimeMs,
      };
      return service ? Object.assign(result, { service }) : result;
    });
}

export function heartbeatHistory(db: DatabaseSync, id: number, before?: number) {
  if (!findHeartbeat(db, id)) return null;
  return syncDatabase(db)
    .select({
      id: heartbeatEvents.id,
      type: heartbeatEvents.type,
      runId: heartbeatEvents.runId,
      message: heartbeatEvents.message,
      receivedAt: heartbeatEvents.receivedAt,
      occurredAt: heartbeatEvents.occurredAt,
      stale: heartbeatEvents.stale,
      duringMaintenance: heartbeatEvents.duringMaintenance,
      occurrenceId: heartbeatEvents.occurrenceId,
    })
    .from(heartbeatEvents)
    .where(
      and(
        eq(heartbeatEvents.monitorId, id),
        before === undefined ? undefined : lt(heartbeatEvents.id, before),
      ),
    )
    .orderBy(desc(heartbeatEvents.id))
    .limit(100)
    .all()
    .map((row) =>
      Object.assign(row, {
        type: z.enum(['start', 'success', 'failure', 'signal']).parse(row.type),
      }),
    );
}

export function validateHeartbeatService(db: DatabaseSync, id: number | null | undefined) {
  if (id === null || id === undefined) return;
  const found = syncDatabase(db)
    .select({ id: services.id })
    .from(services)
    .where(eq(services.id, id))
    .get();
  if (!found) throw new InputError('invalid-data');
}
