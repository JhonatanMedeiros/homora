import type { DatabaseSync } from 'node:sqlite';

/** Ingestion and scheduled work serialize on the SQLite writer. */
export function heartbeatTransaction<T>(db: DatabaseSync, work: () => T): T {
  if (db.isTransaction) throw new Error('Heartbeat transaction must be outermost');
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}
