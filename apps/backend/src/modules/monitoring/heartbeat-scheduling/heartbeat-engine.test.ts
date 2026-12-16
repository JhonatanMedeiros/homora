import { expect, it } from 'vitest';
import { asc } from 'drizzle-orm';
import { HeartbeatTimestampInvalid } from '../heartbeat-ingestion/heartbeat-order.js';
import { createHeartbeatConfig } from '../heartbeat-config/heartbeat-config.js';
import {
  createDatabase,
  getSqliteHandle,
  heartbeatEvents,
  heartbeats,
  monitors,
  serviceIncidents,
  syncDatabase,
} from '@homora/db';
import {
  createHeartbeatEngine,
  heartbeatTokenHash,
  HeartbeatIdempotencyConflict,
} from './heartbeat-engine.js';

function engineFixture() {
  const database = createDatabase(':memory:');
  const db = getSqliteHandle(database.db);
  const orm = syncDatabase(db);
  const monitor = orm.insert(monitors).values({ name: 'Job' }).returning().get();
  orm
    .insert(heartbeats)
    .values({
      monitorId: monitor.id,
      schedule: JSON.stringify({ kind: 'interval', intervalMs: 60_000, anchor: 0 }),
      timezone: 'UTC',
      toleranceMs: 10_000,
      maxRuntimeMs: 60_000,
      tokenHash: heartbeatTokenHash('token-a'),
      activatedAt: 0,
      evaluatedAt: 0,
      nextAt: 60_000,
    })
    .run();
  return { database, db, orm, monitor };
}

it('authenticates, deduplicates and applies incidents in the event transaction', () => {
  const { database, db, orm, monitor } = engineFixture();
  try {
    let now = 70_001;
    const recorded: string[] = [];
    const announced: string[] = [];
    const engine = createHeartbeatEngine(
      db,
      (transition) => {
        expect(db.isTransaction).toBe(true);
        recorded.push(transition.kind);
      },
      (transition) => {
        expect(db.isTransaction).toBe(false);
        announced.push(transition.kind);
      },
      () => now,
    );
    const event = { type: 'signal' as const, eventId: 'one' };
    expect(engine.receive(monitor.id, 'bad', event)).toBe('unauthorized');
    expect(engine.receive(999, 'bad', event)).toBe('unauthorized');
    expect(engine.receive(monitor.id, 'token-a', event)).toBe('accepted');
    expect(recorded).toEqual(['down']);
    expect(announced).toEqual(['down']);
    expect(createHeartbeatConfig(db, () => now).get(monitor.id)?.occurrences).toMatchObject({
      reported: 0,
      missed: 1,
    });
    expect(engine.receive(monitor.id, 'token-a', event)).toBe('duplicate');
    expect(() => engine.receive(monitor.id, 'token-a', { ...event, message: 'different' })).toThrow(
      HeartbeatIdempotencyConflict,
    );
    expect(orm.select().from(heartbeatEvents).all()).toHaveLength(1);
    now = 120_000;
    expect(engine.receive(monitor.id, 'token-a', { ...event, eventId: 'two' })).toBe('accepted');
    expect(recorded).toEqual(['down', 'up']);
    expect(createHeartbeatConfig(db, () => now).get(monitor.id)?.occurrences).toMatchObject({
      reported: 1,
      missed: 1,
    });
    expect(orm.select().from(serviceIncidents).all()).toMatchObject([
      { startedAt: 70_000, endedAt: 120_000 },
    ]);
    expect(orm.select().from(heartbeatEvents).all()[1].occurrenceId).not.toBeNull();
  } finally {
    database.close();
  }
});

it('records out-of-order events without letting them replace newer state', () => {
  const { database, db, orm, monitor } = engineFixture();
  try {
    let now = 60_000;
    const engine = createHeartbeatEngine(
      db,
      () => {},
      () => {},
      () => now,
    );
    expect(
      engine.receive(monitor.id, 'token-a', { type: 'signal', eventId: 'new', occurredAt: 59_000 }),
    ).toBe('accepted');
    now = 61_000;
    expect(
      engine.receive(monitor.id, 'token-a', {
        type: 'failure',
        eventId: 'old',
        occurredAt: 58_000,
      }),
    ).toBe('accepted');
    const events = orm.select().from(heartbeatEvents).orderBy(asc(heartbeatEvents.id)).all();
    expect(events.map((event) => event.stale)).toEqual([false, true]);
    expect(orm.select().from(serviceIncidents).all()).toEqual([]);
    expect(() =>
      engine.receive(monitor.id, 'token-a', {
        type: 'failure',
        eventId: 'future',
        occurredAt: 400_000,
      }),
    ).toThrow(HeartbeatTimestampInvalid);
    expect(orm.select().from(heartbeatEvents).all()).toHaveLength(2);
  } finally {
    database.close();
  }
});
