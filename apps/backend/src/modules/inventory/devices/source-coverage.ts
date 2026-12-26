/**
 * How well each source that reads clients is being read, without saying anything about a client:
 * times, a fixed failure reason and access points by count only.
 */
import type { DatabaseSync } from 'node:sqlite';
import { and, desc, eq, gte, isNotNull, isNull } from 'drizzle-orm';
import {
  inventoryDeviceSources,
  networkEventStates,
  networkSourcePeriods,
  syncDatabase,
} from '@homora/db';
import { NETWORK_EVENT_LIMITS, NETWORK_READ_FAILURES } from '@homora/shared';

const periods = networkSourcePeriods;
const states = networkEventStates;
const MAX_GAP_MS = NETWORK_EVENT_LIMITS.maxGapSeconds * 1000;

function latestPeriod(
  db: DatabaseSync,
  source: { connectionId: number; generation: number },
  failed: boolean,
  now: number,
) {
  return syncDatabase(db)
    .select()
    .from(periods)
    .where(
      and(
        eq(periods.connectionId, source.connectionId),
        eq(periods.generation, source.generation),
        failed ? isNotNull(periods.failure) : isNull(periods.failure),
        gte(periods.endAt, now - NETWORK_EVENT_LIMITS.sourceHistoryMs),
      ),
    )
    .orderBy(desc(periods.endAt), desc(periods.id))
    .limit(1)
    .get();
}

/** Null when the source has reported no access point, which is not the same as having none. */
function accessPoints(db: DatabaseSync, connectionId: number, now: number) {
  const rows = syncDatabase(db)
    .select({ present: states.present, seenAt: states.seenAt })
    .from(states)
    .where(
      and(
        eq(states.connectionId, connectionId),
        eq(states.subject, 'access-point'),
        gte(states.seenAt, now - NETWORK_EVENT_LIMITS.clientHistoryMs),
      ),
    )
    .all();
  if (rows.length === 0) return null;
  const current = rows.filter((row) => now - row.seenAt <= MAX_GAP_MS);
  return {
    online: current.filter((row) => row.present).length,
    offline: current.filter((row) => !row.present).length,
    unknown: rows.length - current.length,
  };
}

/** One entry per connection whose client collection a person turned on. */
export function readSourceCoverage(db: DatabaseSync, now = Date.now()) {
  return syncDatabase(db)
    .select()
    .from(inventoryDeviceSources)
    .where(eq(inventoryDeviceSources.individual, true))
    .all()
    .map((source) => {
      const read = latestPeriod(db, source, false, now);
      const failed = latestPeriod(db, source, true, now);
      const reason = failed && failed.endAt > (read?.endAt ?? 0) ? failed.failure : null;
      return {
        connectionId: source.connectionId,
        lastReadingAt: read?.endAt ?? null,
        current: read !== undefined && now - read.endAt <= MAX_GAP_MS,
        coversAllClients: read ? !read.partial : null,
        failure: NETWORK_READ_FAILURES.find((item) => item === reason) ?? null,
        accessPoints: accessPoints(db, source.connectionId, now),
      };
    });
}
