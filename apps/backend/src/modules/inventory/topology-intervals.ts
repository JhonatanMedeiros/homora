/**
 * Ending the intervals of stored topology links. It lives apart from the views so that whatever
 * takes a record out of use can end its links without importing them.
 */
import type { DatabaseSync } from 'node:sqlite';
import { and, count, desc, eq, isNotNull, isNull, or, sql, type SQL } from 'drizzle-orm';
import { inventoryTopologyLinks, syncDatabase } from '@homora/db';
import { TOPOLOGY_LIMITS } from '@homora/shared';
import { atomically } from '../../core/atomically.js';

const links = inventoryTopologyLinks;

/** The oldest ended links go once more are kept than the history holds. */
function trimEnded(db: DatabaseSync) {
  const store = syncDatabase(db);
  const extra = store
    .select({ id: links.id })
    .from(links)
    .where(isNotNull(links.endedAt))
    .orderBy(desc(links.endedAt), desc(links.id))
    // SQLite takes an offset only after a limit.
    .limit(Number.MAX_SAFE_INTEGER)
    .offset(TOPOLOGY_LIMITS.endedKept)
    .all();
  for (const { id } of extra) store.delete(links).where(eq(links.id, id)).run();
}

/** Ends the open links that match, inside the history cap. */
export function endOpenLinks(db: DatabaseSync, where: SQL | undefined, now: number) {
  atomically(db, () => {
    syncDatabase(db)
      .update(links)
      // A clock set back never makes an interval end before it began.
      .set({ endedAt: sql`max(${now}, ${links.createdAt})` })
      .where(and(where, isNull(links.endedAt)))
      .run();
    trimEnded(db);
  });
}

const naming = (assetId: number) => or(eq(links.assetId, assetId), eq(links.peerAssetId, assetId));

/**
 * An archived record is out of use, as for its rack units and addresses: nothing joins it from
 * then on. A link left open would be out of sight and still count against the limit.
 */
export function endRecordLinks(db: DatabaseSync, assetId: number, now = Date.now()) {
  endOpenLinks(db, naming(assetId), now);
}

export function countRecordLinks(db: DatabaseSync, assetId: number) {
  return syncDatabase(db)
    .select({ n: count() })
    .from(links)
    .where(and(naming(assetId), isNull(links.endedAt)))
    .get()!.n;
}
