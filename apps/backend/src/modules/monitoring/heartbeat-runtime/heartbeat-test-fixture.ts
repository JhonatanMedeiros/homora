import { createDatabase, getSqliteHandle, heartbeats, monitors, syncDatabase } from '@homora/db';

/** A real migrated database with one passive monitor for persistence-focused tests. */
export function heartbeatTestFixture() {
  const database = createDatabase(':memory:');
  const sqlite = getSqliteHandle(database.db);
  const orm = syncDatabase(sqlite);
  const monitor = orm.insert(monitors).values({ name: 'Job' }).returning().get();
  orm
    .insert(heartbeats)
    .values({
      monitorId: monitor.id,
      schedule: '{}',
      timezone: 'UTC',
      toleranceMs: 0,
      tokenHash: 'hash',
      activatedAt: 0,
      evaluatedAt: 0,
      nextAt: 1,
    })
    .run();
  return { database, sqlite, orm, monitor };
}
