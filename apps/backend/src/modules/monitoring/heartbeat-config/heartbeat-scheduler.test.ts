import { expect, it, vi } from 'vitest';
import { createDatabase, getSqliteHandle, heartbeatEvents, syncDatabase } from '@homora/db';
import { createHeartbeatConfig } from './heartbeat-config.js';
import { createHeartbeatEngine } from '../heartbeat-runtime/heartbeat-engine.js';
import { startHeartbeatScheduler } from '../heartbeat-runtime/heartbeat-scheduler.js';
import { noopLog } from '../../../core/logger.js';

it('prunes expired event history for paused heartbeats without publishing a state change', () => {
  const database = createDatabase(':memory:');
  try {
    const db = getSqliteHandle(database.db);
    let now = 0;
    const config = createHeartbeatConfig(db, () => now);
    const created = config.create({
      name: 'Job',
      schedule: { kind: 'interval', intervalMs: 60_000, anchor: 0 },
      toleranceMs: 0,
      maxRuntimeMs: null,
      isPublic: false,
    });
    syncDatabase(db)
      .insert(heartbeatEvents)
      .values({
        monitorId: created.heartbeat.id,
        eventId: 'old',
        fingerprint: 'hash',
        type: 'signal',
        receivedAt: 0,
        occurredAt: 0,
      })
      .run();
    now = 1;
    config.enable(created.heartbeat.id, false);
    now = 31 * 24 * 60 * 60_000;
    const engine = createHeartbeatEngine(
      db,
      () => {},
      () => {},
      () => now,
    );
    const changed = vi.fn<(id: number) => void>();
    const stop = startHeartbeatScheduler(db, engine, changed, noopLog);
    stop();
    expect(syncDatabase(db).select().from(heartbeatEvents).all()).toEqual([]);
    expect(config.get(created.heartbeat.id)?.status).toBe('disabled');
    expect(changed).not.toHaveBeenCalled();
  } finally {
    database.close();
  }
});
