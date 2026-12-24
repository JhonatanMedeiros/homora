/**
 * Which monitors are failing now, or were around one incident. Automatic incidents, and the
 * checks Homora held for having lost its own connectivity, which open none. Read only.
 */
import type { DatabaseSync } from 'node:sqlite';
import { eq } from 'drizzle-orm';
import { monitors, serviceIncidents, syncDatabase } from '@homora/db';
import { IMPACT_LIMITS } from '@homora/shared';
import {
  checksBetween,
  heldMonitors,
  heldSince,
  incidentsBetween,
  measurementFailuresBetween,
} from '../../monitoring/index.js';
import type { MonitorStates } from '../monitor-links.js';
import type { Failure } from './impact-evidence.js';
import { monitorKey } from './impact-graph.js';

/** More incidents than are explained are read, so an old failure upstream is still found. */
const INCIDENTS_READ = IMPACT_LIMITS.failures * 3;

export type Moment = {
  /** The monitor of the incident asked about. */
  anchor: Failure | null;
  failures: Map<string, Failure>;
  explain: Failure[];
  /** Whether it is over, so only what held then may be used. */
  past: boolean;
  truncated: boolean;
  /** Homora could not measure then, so some failures opened no incident. */
  unmeasured: boolean;
};

const failure = (
  monitorId: number,
  start: number,
  end: number | null,
  held: boolean,
  stale = false,
): Failure => ({ monitorId, key: monitorKey(monitorId), start, end, held, stale });

/** One per monitor: the one going at `at`, or else the one that started closest to it. */
function keep(found: Map<string, Failure>, item: Failure, at: number) {
  const other = found.get(item.key);
  const going = (value: Failure) => value.start <= at && (value.end === null || value.end >= at);
  if (
    !other ||
    (going(item) && !going(other)) ||
    (going(item) === going(other) && Math.abs(item.start - at) < Math.abs(other.start - at))
  )
    found.set(item.key, item);
}

const bounded = (items: Failure[], anchor: Failure | null) => {
  const ordered = items.sort((a, b) => b.start - a.start || a.monitorId - b.monitorId);
  const kept = ordered.slice(0, IMPACT_LIMITS.failures);
  if (anchor && !kept.includes(anchor)) kept.splice(-1, 1, anchor);
  return { explain: kept, truncated: ordered.length > kept.length };
};

function incidentsOf(db: DatabaseSync, from: number, to: number) {
  const rows = incidentsBetween(db, from, to, null, INCIDENTS_READ + 1, 'automatic');
  return {
    truncated: rows.length > INCIDENTS_READ,
    incidents: rows.slice(0, INCIDENTS_READ).map((row) => row.incident),
  };
}

export function currentFailures(db: DatabaseSync, states: MonitorStates, now: number): Moment {
  const current = states();
  const stale = (id: number) => current.get(id)?.stale ?? true;
  const found = new Map<string, Failure>();
  const { incidents, truncated } = incidentsOf(db, now, now);
  for (const row of incidents)
    if (row.endedAt === null)
      keep(found, failure(row.serviceId, row.startedAt, null, false, stale(row.serviceId)), now);
  // A held reading that is no longer current says nothing about now.
  const held = heldMonitors(db).filter((id) => !found.has(monitorKey(id)) && !stale(id));
  // Since when is read from each one's history, so no more are read than are explained.
  for (const id of held.slice(0, IMPACT_LIMITS.failures)) {
    const since = heldSince(db, id);
    if (since !== null) found.set(monitorKey(id), failure(id, since, null, true));
  }
  const list = bounded([...found.values()], null);
  return {
    anchor: null,
    failures: found,
    explain: list.explain,
    past: false,
    truncated: truncated || held.length > IMPACT_LIMITS.failures || list.truncated,
    unmeasured: measurementFailuresBetween(db, now, now, null, 1).some(
      (item) => item.endedAt === null,
    ),
  };
}

export function incidentFailures(
  db: DatabaseSync,
  states: MonitorStates,
  incidentId: number,
  now: number,
): Moment | null {
  const row = syncDatabase(db)
    .select()
    .from(serviceIncidents)
    .where(eq(serviceIncidents.id, incidentId))
    .get();
  if (!row || row.origin !== 'automatic' || row.startedAt > now) return null;
  const past = row.endedAt !== null;
  const at = row.startedAt;
  const from = at - IMPACT_LIMITS.togetherMs;
  const to = Math.min(now, at + IMPACT_LIMITS.togetherMs);
  const current = states();
  const stale = (id: number, end: number | null) =>
    !past && end === null && (current.get(id)?.stale ?? true);
  const anchor = failure(row.serviceId, at, row.endedAt, false, stale(row.serviceId, row.endedAt));
  const found = new Map<string, Failure>([[anchor.key, anchor]]);
  const { incidents, truncated } = incidentsOf(db, from, to);
  for (const item of incidents)
    if (item.serviceId !== row.serviceId)
      keep(
        found,
        failure(
          item.serviceId,
          item.startedAt,
          item.endedAt,
          false,
          stale(item.serviceId, item.endedAt),
        ),
        at,
      );
  const ids = syncDatabase(db)
    .select({ id: monitors.id })
    .from(monitors)
    .all()
    .map((monitor) => monitor.id);
  for (const [id, tally] of checksBetween(db, ids, from, to))
    if (tally.firstHeld !== null && !found.has(monitorKey(id)))
      found.set(monitorKey(id), failure(id, tally.firstHeld, null, true));
  const near = [...found.values()].filter(
    (item) => Math.abs(item.start - at) <= IMPACT_LIMITS.togetherMs,
  );
  const list = bounded(near, found.get(anchor.key)!);
  return {
    anchor: found.get(anchor.key)!,
    failures: found,
    explain: list.explain,
    past,
    truncated: truncated || list.truncated,
    unmeasured: measurementFailuresBetween(db, from, to, null, 1).length > 0,
  };
}
