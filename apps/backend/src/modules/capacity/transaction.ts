import type { DatabaseSync } from 'node:sqlite';

/** Savepoints allow a whole report to commit atomically while stores remain usable alone. */
export function capacityTransaction<T>(db: DatabaseSync, work: () => T): T {
  db.exec('SAVEPOINT capacity_operation');
  try {
    const result = work();
    db.exec('RELEASE capacity_operation');
    return result;
  } catch (error) {
    db.exec('ROLLBACK TO capacity_operation');
    db.exec('RELEASE capacity_operation');
    throw error;
  }
}
