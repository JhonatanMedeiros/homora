/**
 * The periods a record was out of use, from retirement or archiving until restoration. At most one
 * is open, and it is the one `endedOn` shows: the record is out of use from that day.
 */
import type { DatabaseSync } from 'node:sqlite';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { inventoryStoppages, syncDatabase } from '@homora/db';
import { addDays } from '@homora/shared';
import { serverToday } from '../assets/index.js';
import { InventoryError } from '../errors.js';

const stoppages = inventoryStoppages;

function openStoppage(db: DatabaseSync, assetId: number) {
  return syncDatabase(db)
    .select()
    .from(stoppages)
    .where(and(eq(stoppages.assetId, assetId), isNull(stoppages.restoredOn)))
    .get();
}

/** The last day the record was back in use, or null when it never stopped. */
function lastBackOn(db: DatabaseSync, assetId: number) {
  const last = syncDatabase(db)
    .select()
    .from(stoppages)
    .where(eq(stoppages.assetId, assetId))
    .orderBy(desc(stoppages.id))
    .get();
  return last ? (last.restoredOn ?? last.stoppedOn) : null;
}

/**
 * Retiring or archiving on `on`: that day still counts. A record already out of use keeps its date.
 */
export function stopOn(
  db: DatabaseSync,
  row: { id: number; endedOn: string | null },
  on: string,
  now: number,
) {
  if (on > addDays(serverToday(), 1)) throw new InventoryError('inventory-date-order');
  if (row.endedOn !== null) return;
  const back = lastBackOn(db, row.id);
  if (back !== null && on < back) throw new InventoryError('inventory-date-order');
  startStoppage(db, row.id, on, now);
}

/** Restoring on `on`: that day counts. It cannot be earlier than the day the record stopped. */
export function resumeOn(db: DatabaseSync, assetId: number, on: string) {
  const open = openStoppage(db, assetId);
  if (!open) throw new InventoryError('inventory-invalid');
  if (on > addDays(serverToday(), 1) || on < open.stoppedOn)
    throw new InventoryError('inventory-date-order');
  syncDatabase(db).update(stoppages).set({ restoredOn: on }).where(eq(stoppages.id, open.id)).run();
}

/** Opens a period whose last day in use is `on`. */
export function startStoppage(db: DatabaseSync, assetId: number, on: string, now: number) {
  syncDatabase(db)
    .insert(stoppages)
    .values({ assetId, stoppedOn: on, restoredOn: null, createdAt: now })
    .run();
}
