import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { eq } from 'drizzle-orm';
import { knowledgeMonitors, monitors, syncDatabase } from '@homora/db';

/** The identity of a monitor nothing has referred to yet is null. */
export function knownMonitorUid(db: DatabaseSync, monitorId: number): string | null {
  const row = syncDatabase(db)
    .select({ uid: knowledgeMonitors.uid })
    .from(knowledgeMonitors)
    .where(eq(knowledgeMonitors.monitorId, monitorId))
    .get();
  return row?.uid ?? null;
}

/**
 * The identity knowledge keeps for a monitor, created on first use. It goes with the monitor, so
 * a later monitor with the same id or name is a different one.
 */
export function monitorUid(db: DatabaseSync, monitorId: number): string {
  const known = knownMonitorUid(db, monitorId);
  if (known) return known;
  const uid = randomUUID();
  // The foreign key refuses a monitor that does not exist.
  syncDatabase(db).insert(knowledgeMonitors).values({ monitorId, uid }).run();
  return uid;
}

export function liveMonitor(db: DatabaseSync, uid: string) {
  return (
    syncDatabase(db)
      .select({ id: monitors.id, name: monitors.name })
      .from(knowledgeMonitors)
      .innerJoin(monitors, eq(monitors.id, knowledgeMonitors.monitorId))
      .where(eq(knowledgeMonitors.uid, uid))
      .get() ?? null
  );
}
