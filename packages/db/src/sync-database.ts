import type { DatabaseSync, SQLInputValue, StatementResultingChanges } from 'node:sqlite';
import { BetterSQLiteSession } from 'drizzle-orm/better-sqlite3/session';
import { BaseSQLiteDatabase, SQLiteSyncDialect } from 'drizzle-orm/sqlite-core';

/** Typed, synchronous Drizzle queries over the application's `node:sqlite` connection. */
export type SyncDatabase = BaseSQLiteDatabase<'sync', StatementResultingChanges>;

/**
 * Drizzle's synchronous SQLite session speaks the better-sqlite3 statement API. `node:sqlite`
 * has the same calls except `raw()`, which returns rows as arrays; a second statement in array
 * mode provides it. Transactions stay with the stores (`BEGIN`/`COMMIT` on the connection), so
 * this client has none.
 */
function statementClient(sqlite: DatabaseSync) {
  return {
    prepare(sql: string) {
      const statement = sqlite.prepare(sql);
      let arrays: ReturnType<DatabaseSync['prepare']> | undefined;
      const raw = () => {
        if (!arrays) {
          arrays = sqlite.prepare(sql);
          arrays.setReturnArrays(true);
        }
        return arrays;
      };
      return {
        run: (...params: SQLInputValue[]) => statement.run(...params),
        all: (...params: SQLInputValue[]) => statement.all(...params),
        get: (...params: SQLInputValue[]) => statement.get(...params),
        raw: () => ({
          all: (...params: SQLInputValue[]) => raw().all(...params),
          get: (...params: SQLInputValue[]) => raw().get(...params),
        }),
      };
    },
    transaction() {
      throw new Error('Transactions are opened on the connection, not through Drizzle.');
    },
  };
}

const databases = new WeakMap<DatabaseSync, SyncDatabase>();

/** The one Drizzle database of a connection; created on first use. */
export function syncDatabase(sqlite: DatabaseSync): SyncDatabase {
  let db = databases.get(sqlite);
  if (!db) {
    const dialect = new SQLiteSyncDialect();
    // The session only calls the statement methods above.
    const session = new BetterSQLiteSession(statementClient(sqlite) as never, dialect, undefined);
    db = new BaseSQLiteDatabase('sync', dialect, session as never, undefined) as SyncDatabase;
    databases.set(sqlite, db);
  }
  return db;
}
