import { afterEach, describe, expect, it } from 'vitest';
import {
  createDatabase,
  getSqliteHandle,
  heartbeatOccurrences,
  heartbeats,
  monitors,
  syncDatabase,
} from '@homora/db';
import { materializeHeartbeatOccurrences } from './heartbeat-occurrences.js';
import { readHeartbeatState, writeHeartbeatState } from './heartbeat-persistence.js';
import { applyHeartbeatEvent, expireHeartbeat } from '../heartbeat-scheduling/heartbeat-state.js';

const databases: ReturnType<typeof createDatabase>[] = [];
afterEach(() => {
  for (const db of databases.splice(0)) db.close();
});
function setup() {
  const database = createDatabase(':memory:');
  databases.push(database);
  const sqlite = getSqliteHandle(database.db);
  const orm = syncDatabase(sqlite);
  const monitor = orm
    .insert(monitors)
    .values({ name: 'Job', checkType: 'heartbeat' })
    .returning()
    .get();
  const config = orm
    .insert(heartbeats)
    .values({
      monitorId: monitor.id,
      schedule: JSON.stringify({ kind: 'interval', anchor: 60_000, intervalMs: 60_000 }),
      timezone: 'UTC',
      toleranceMs: 90_000,
      maxRuntimeMs: 120_000,
      tokenHash: 'test-hash',
      activatedAt: 0,
      nextAt: 60_000,
      evaluatedAt: 0,
    })
    .returning()
    .get();
  return { sqlite, orm, config };
}

describe('heartbeat state persistence', () => {
  it('creates only windows whose acceptance has started, including overlapping windows', () => {
    const { sqlite, orm, config } = setup();
    expect(materializeHeartbeatOccurrences(sqlite, config, 89_999)).toEqual({
      caughtUp: true,
      created: 1,
    });
    const updated = orm.select().from(heartbeats).get()!;
    expect(materializeHeartbeatOccurrences(sqlite, updated, 90_000)).toEqual({
      caughtUp: true,
      created: 1,
    });
    expect(
      orm
        .select({
          scheduledAt: heartbeatOccurrences.scheduledAt,
          acceptsFrom: heartbeatOccurrences.acceptsFrom,
          deadline: heartbeatOccurrences.deadline,
        })
        .from(heartbeatOccurrences)
        .all(),
    ).toEqual([
      { scheduledAt: 60_000, acceptsFrom: 0, deadline: 150_000 },
      { scheduledAt: 120_000, acceptsFrom: 90_000, deadline: 210_000 },
    ]);
  });

  it('preserves distinct causes and run corrections across reloads', () => {
    const { sqlite, config } = setup();
    materializeHeartbeatOccurrences(sqlite, config, 120_000);
    let state = readHeartbeatState(sqlite, config.monitorId, 1);
    let next = applyHeartbeatEvent(state, { type: 'start', runId: 'job-a' }, 120_000, 1000);
    writeHeartbeatState(sqlite, config.monitorId, state, next, 120_000);
    state = readHeartbeatState(sqlite, config.monitorId, 1);
    next = expireHeartbeat(state, 151_000);
    writeHeartbeatState(sqlite, config.monitorId, state, next, 151_000);
    state = readHeartbeatState(sqlite, config.monitorId, 1);
    expect(new Set(state.conditions.map(({ kind }) => kind))).toEqual(
      new Set(['missed', 'runtime']),
    );
    next = applyHeartbeatEvent(state, { type: 'success', runId: 'job-a' }, 160_000, 1000);
    writeHeartbeatState(sqlite, config.monitorId, state, next, 160_000);
    expect(readHeartbeatState(sqlite, config.monitorId, 1).conditions).toEqual([]);
  });
});
