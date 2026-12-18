import { DatabaseSync } from 'node:sqlite';
import { expect, it } from 'vitest';
import { createDatabase, getSqliteHandle, inspectMigrationHistory } from './index.js';

it('reports a current, older, newer and diverged history without changing the database', () => {
  const db = createDatabase(':memory:');
  const sqlite = getSqliteHandle(db.db);
  const known = db.migrations.known;
  expect(inspectMigrationHistory(sqlite)).toEqual({ state: 'current', known, recorded: known });

  sqlite.exec(
    'DELETE FROM __drizzle_migrations WHERE id = (SELECT MAX(id) FROM __drizzle_migrations)',
  );
  expect(inspectMigrationHistory(sqlite)).toEqual({
    state: 'upgradable',
    known,
    recorded: known - 1,
  });
  // Looking never applies the missing migration.
  expect(inspectMigrationHistory(sqlite).recorded).toBe(known - 1);

  sqlite.exec("INSERT INTO __drizzle_migrations(hash,created_at) VALUES('x',9999999999999)");
  sqlite.exec("INSERT INTO __drizzle_migrations(hash,created_at) VALUES('y',99999999999999)");
  expect(inspectMigrationHistory(sqlite).state).toBe('diverged');
});

it('treats a newer build as ahead and a database that was never migrated as empty', () => {
  const db = createDatabase(':memory:');
  const sqlite = getSqliteHandle(db.db);
  const known = db.migrations.known;
  // A build older than the database: one more recorded migration than this build knows.
  sqlite.exec("INSERT INTO __drizzle_migrations(hash,created_at) VALUES('future',99999999999999)");
  expect(inspectMigrationHistory(sqlite)).toEqual({ state: 'ahead', known, recorded: known + 1 });
  const blank = new DatabaseSync(':memory:');
  expect(inspectMigrationHistory(blank)).toEqual({ state: 'empty', known, recorded: 0 });
  blank.close();
});
