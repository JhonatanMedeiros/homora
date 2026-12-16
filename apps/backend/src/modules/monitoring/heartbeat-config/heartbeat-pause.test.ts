import { afterEach, expect, it } from 'vitest';
import { createDatabase, getSqliteHandle, serviceMaintenance, syncDatabase } from '@homora/db';
import { createHeartbeatConfig } from './heartbeat-config.js';
import { createHeartbeatEngine } from '../heartbeat-runtime/heartbeat-engine.js';

const databases: ReturnType<typeof createDatabase>[] = [];
afterEach(() => {
  for (const database of databases.splice(0)) database.close();
});

function fixture() {
  const database = createDatabase(':memory:');
  databases.push(database);
  const db = getSqliteHandle(database.db);
  let now = 0;
  const clock = () => now;
  const config = createHeartbeatConfig(db, clock);
  const input = {
    name: 'Job',
    schedule: { kind: 'interval' as const, intervalMs: 60_000, anchor: 0 },
    toleranceMs: 30_000,
    maxRuntimeMs: 120_000,
    isPublic: false,
  };
  const created = config.create(input);
  const engine = createHeartbeatEngine(
    db,
    () => {},
    () => {},
    clock,
  );
  const move = (at: number) => {
    now = at;
  };
  move(60_000);
  expect(
    engine.receive(created.heartbeat.id, created.token, {
      type: 'start',
      eventId: 'start',
      runId: 'run',
    }),
  ).toBe('accepted');
  return { db, config, input, engine, id: created.heartbeat.id, move };
}

it('pauses an open run across disable, edits, and reactivation', () => {
  const { config, input, engine, id, move } = fixture();
  move(70_000);
  config.enable(id, false);
  move(130_000);
  config.update(id, { ...input, toleranceMs: 10_000 });
  move(170_000);
  config.enable(id, true);
  expect(config.get(id)?.runs[0].deadline).toBe(280_000);
  move(280_000);
  engine.tick(id);
  expect(config.get(id)?.conditions.some((condition) => condition.kind === 'runtime')).toBe(false);
  move(280_001);
  engine.tick(id);
  expect(config.get(id)?.conditions).toEqual(
    expect.arrayContaining([expect.objectContaining({ kind: 'runtime', runId: 'run' })]),
  );
});

it('preserves the beginning of maintenance when editing a schedule', () => {
  const { db, config, input, engine, id, move } = fixture();
  syncDatabase(db)
    .insert(serviceMaintenance)
    .values({ serviceId: id, startsAt: 70_000, endsAt: 180_000, note: '' })
    .run();
  move(120_000);
  expect(engine.tick(id).suspended).toBe(true);
  move(130_000);
  config.update(id, { ...input, toleranceMs: 10_000 });
  move(180_000);
  engine.tick(id);
  expect(config.get(id)?.runs[0].deadline).toBe(290_000);
});

it('counts overlapping maintenance and disabled time only once for open runs', () => {
  const { db, config, engine, id, move } = fixture();
  syncDatabase(db)
    .insert(serviceMaintenance)
    .values({ serviceId: id, startsAt: 70_000, endsAt: 180_000, note: '' })
    .run();
  move(100_000);
  expect(engine.tick(id).suspended).toBe(true);
  move(120_000);
  config.enable(id, false);
  move(150_000);
  config.enable(id, true);
  expect(config.get(id)?.runs[0].deadline).toBe(260_000);
  move(180_000);
  engine.tick(id);
  expect(config.get(id)?.runs[0].deadline).toBe(290_000);
});
