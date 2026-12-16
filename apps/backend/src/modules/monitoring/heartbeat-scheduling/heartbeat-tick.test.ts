import { expect, it } from 'vitest';
import {
  createDatabase,
  getSqliteHandle,
  heartbeats,
  monitors,
  serviceMaintenance,
  syncDatabase,
} from '@homora/db';
import { advanceHeartbeat } from './heartbeat-tick.js';
import { readHeartbeatState } from '../heartbeat-ingestion/heartbeat-persistence.js';

it('opens the first deadline, suspends during maintenance and starts a new schedule afterwards', () => {
  const database = createDatabase(':memory:');
  try {
    const sqlite = getSqliteHandle(database.db);
    const orm = syncDatabase(sqlite);
    const monitor = orm.insert(monitors).values({ name: 'Job' }).returning().get();
    orm
      .insert(heartbeats)
      .values({
        monitorId: monitor.id,
        schedule: JSON.stringify({ kind: 'interval', intervalMs: 60_000, anchor: 0 }),
        timezone: 'UTC',
        toleranceMs: 10_000,
        maxRuntimeMs: 120_000,
        tokenHash: 'hash',
        activatedAt: 0,
        evaluatedAt: 0,
        nextAt: 60_000,
      })
      .run();
    orm
      .insert(serviceMaintenance)
      .values({ serviceId: monitor.id, startsAt: 90_000, endsAt: 180_000, note: '' })
      .run();
    expect(advanceHeartbeat(sqlite, monitor.id, 70_000).transitions).toEqual([]);
    expect(advanceHeartbeat(sqlite, monitor.id, 70_001).transitions).toMatchObject([
      { kind: 'down', startedAt: 70_000 },
    ]);
    expect(advanceHeartbeat(sqlite, monitor.id, 120_000)).toMatchObject({
      suspended: true,
      transitions: [],
    });
    expect(advanceHeartbeat(sqlite, monitor.id, 180_000)).toMatchObject({
      suspended: false,
      transitions: [],
    });
    const config = orm.select().from(heartbeats).get()!;
    expect(config).toMatchObject({ generation: 2, activatedAt: 180_000 });
    const state = readHeartbeatState(sqlite, monitor.id, config.generation);
    expect(state.windows).toMatchObject([{ scheduledAt: 240_000, deadline: 250_000 }]);
    expect(state.conditions).toMatchObject([{ kind: 'missed', startedAt: 70_000 }]);
  } finally {
    database.close();
  }
});
