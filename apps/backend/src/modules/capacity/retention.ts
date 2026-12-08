import type { DatabaseSync } from 'node:sqlite';
import { syncDatabase } from '@homora/db';
import { capacityTransaction } from './transaction.js';
import { advanceCapacityRollup } from './rollups.js';
import { pruneCapacity } from './prune.js';

/** Advance bounded, crash-safe rollups before pruning. The caller schedules repeated runs. */
export function maintainCapacity(
  sqlite: DatabaseSync,
  seriesId: string,
  now: number,
  maxBuckets = 24,
) {
  if (
    !Number.isSafeInteger(now) ||
    now < 0 ||
    !Number.isInteger(maxBuckets) ||
    maxBuckets < 1 ||
    maxBuckets > 100
  )
    throw new Error('Invalid capacity maintenance parameters');
  const db = syncDatabase(sqlite);
  let completed = 0;
  while (completed < maxBuckets) {
    if (!capacityTransaction(sqlite, () => advanceCapacityRollup(db, seriesId, now))) break;
    completed++;
  }
  capacityTransaction(sqlite, () => pruneCapacity(db, seriesId, now));
  return completed;
}
