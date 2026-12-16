import type { DatabaseSync } from 'node:sqlite';
import { eq } from 'drizzle-orm';
import { heartbeats, monitors, syncDatabase } from '@homora/db';
import { heartbeatScheduleSchema } from '@homora/contracts';
import { heartbeatTokenHash, makeHeartbeatToken } from '../heartbeat-runtime/index.js';
import { heartbeatTransaction } from '../heartbeat-runtime/index.js';
import { checkedHeartbeatNext } from './heartbeat-config-schedule.js';
import { heartbeatDetails } from '../heartbeat-views/index.js';
import { bumpConfigVersion } from '../../../core/config-version.js';
import { shiftHeartbeatRuns } from '../heartbeat-runtime/index.js';

export class HeartbeatCredentialMissing extends Error {}

export function enableHeartbeat(
  db: DatabaseSync,
  id: number,
  enabled: boolean,
  clock: () => number,
) {
  return heartbeatTransaction(db, () => {
    const row = syncDatabase(db)
      .select()
      .from(heartbeats)
      .where(eq(heartbeats.monitorId, id))
      .get();
    if (!row) return null;
    if (row.enabled === enabled) return heartbeatDetails(db, row);
    if (enabled && row.tokenHash === '') throw new HeartbeatCredentialMissing();
    const now = clock();
    const schedule = heartbeatScheduleSchema.parse(JSON.parse(row.schedule));
    if (enabled) shiftHeartbeatRuns(db, id, now - row.activatedAt);
    const updated = syncDatabase(db)
      .update(heartbeats)
      .set({
        enabled,
        generation: row.generation + 1,
        activatedAt: enabled ? now : (row.maintenanceSince ?? now),
        evaluatedAt: now,
        nextAt: checkedHeartbeatNext(schedule, now),
        lastScheduledAt: null,
        maintenanceSince: null,
        maintenanceUntil: null,
      })
      .where(eq(heartbeats.monitorId, id))
      .returning()
      .get();
    return heartbeatDetails(db, updated);
  });
}

export function rotateHeartbeatToken(db: DatabaseSync, id: number) {
  const token = makeHeartbeatToken();
  const updated = syncDatabase(db)
    .update(heartbeats)
    .set({ tokenHash: heartbeatTokenHash(token) })
    .where(eq(heartbeats.monitorId, id))
    .returning({ id: heartbeats.monitorId })
    .get();
  return updated ? { token } : null;
}

export function removeHeartbeat(db: DatabaseSync, id: number) {
  return heartbeatTransaction(db, () => {
    if (
      !syncDatabase(db)
        .select({ id: heartbeats.monitorId })
        .from(heartbeats)
        .where(eq(heartbeats.monitorId, id))
        .get()
    )
      return false;
    syncDatabase(db).delete(monitors).where(eq(monitors.id, id)).run();
    bumpConfigVersion(db);
    return true;
  });
}
