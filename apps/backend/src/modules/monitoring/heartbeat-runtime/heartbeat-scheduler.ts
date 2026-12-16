import type { DatabaseSync } from 'node:sqlite';
import { heartbeats, syncDatabase } from '@homora/db';
import type { Log } from '../../../core/logger.js';
import type { createHeartbeatEngine } from './heartbeat-engine.js';

/** Timers are advisory; persisted deadlines are reconciled again after every restart. */
export function startHeartbeatScheduler(
  db: DatabaseSync,
  engine: ReturnType<typeof createHeartbeatEngine>,
  changed: (id: number) => void,
  log: Log,
) {
  let nextPausedCleanup = 0;
  const run = () => {
    const now = Date.now();
    const cleanPaused = now >= nextPausedCleanup;
    let pausedCleanupFailed = false;
    const rows = syncDatabase(db)
      .select({ id: heartbeats.monitorId, enabled: heartbeats.enabled })
      .from(heartbeats)
      .all();
    for (const { id, enabled } of rows) {
      if (!enabled && !cleanPaused) continue;
      try {
        engine.tick(id);
        if (enabled) changed(id);
      } catch {
        if (!enabled) pausedCleanupFailed = true;
        log.error({ heartbeat: id }, 'heartbeat scheduler could not reconcile');
      }
    }
    if (cleanPaused) nextPausedCleanup = now + (pausedCleanupFailed ? 10_000 : 60 * 60_000);
  };
  try {
    run();
  } catch {
    log.error('heartbeat scheduler could not read configurations');
  }
  const timer = setInterval(() => {
    try {
      run();
    } catch {
      log.error('heartbeat scheduler could not read configurations');
    }
  }, 10_000);
  timer.unref();
  return () => clearInterval(timer);
}
