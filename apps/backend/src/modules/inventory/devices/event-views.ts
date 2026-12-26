/**
 * The events screen: changes seen by network sources, the stretches nobody can speak for, and the
 * monitor's own incidents, in one order by time. Nothing here says that one caused another.
 */
import type { DatabaseSync } from 'node:sqlite';
import { and, desc, eq, gte, inArray, isNull, lt, max, min, or, type SQL } from 'drizzle-orm';
import type {
  NetworkEventEntry,
  NetworkEvents,
  NetworkEventSource,
  NetworkEventsQuery,
} from '@homora/contracts';
import {
  integrationInstances,
  inventoryAssets,
  inventoryDevices,
  inventoryDeviceSightings,
  inventoryDeviceSources,
  inventoryMonitorLinks,
  networkEvents,
  networkSourcePeriods,
  syncDatabase,
} from '@homora/db';
import {
  NETWORK_EVENT_KINDS,
  NETWORK_EVENT_LIMITS,
  isIncidentCategory,
  NETWORK_READ_FAILURES,
  type NetworkEventCategory,
  type NetworkEventKind,
  type NetworkEventPeriod,
} from '@homora/shared';
import { connectivityReferences } from '../../devices/index.js';
import { incidentsBetween, measurementFailuresBetween } from '../../monitoring/index.js';
import { InventoryError } from '../errors.js';
import { assetRow } from '../lookups.js';
import { deviceTypes } from './access-points.js';
import type { Collects } from './device-sources.js';
import { deviceProfile } from './device-writes.js';
import { purgeSightings } from './sightings.js';

const events = networkEvents;
const periods = networkSourcePeriods;
const sightings = inventoryDeviceSightings;
const sources = inventoryDeviceSources;

const DAY = 24 * 3_600_000;
const PERIOD_MS: Record<NetworkEventPeriod, number> = {
  '24h': DAY,
  '7d': 7 * DAY,
  '30d': 30 * DAY,
};
const MAX_GAP_MS = NETWORK_EVENT_LIMITS.maxGapSeconds * 1000;
const FLAP_MS = NETWORK_EVENT_LIMITS.flapSeconds * 1000;

const KINDS: Record<NetworkEventCategory, NetworkEventKind[]> = {
  presence: ['connected', 'left', 'intermittent'],
  'access-point': ['roamed'],
  connectivity: ['ap-offline', 'ap-online', 'ap-intermittent'],
  incidents: [],
  internet: [],
};

/** An archived record has no sheet to lead to; the client is named by what the source said. */
const listedRecord = and(
  eq(inventoryAssets.id, inventoryDeviceSightings.assetId),
  isNull(inventoryAssets.archivedAt),
);

/**
 * The changes of the period, latest first, so that one still flapping stays on the first page. A
 * client's are only served while they are kept.
 */
function changes(
  db: DatabaseSync,
  now: number,
  from: number,
  filter: { category?: NetworkEventCategory; assetId: number | null },
  limit: number,
): NetworkEventEntry[] {
  const identifiable = now - NETWORK_EVENT_LIMITS.clientHistoryMs;
  const where: (SQL | undefined)[] = [
    gte(events.lastAt, from),
    or(isNull(events.sightingId), gte(events.lastAt, identifiable)),
    filter.category ? inArray(events.kind, KINDS[filter.category]) : undefined,
    filter.assetId === null ? undefined : eq(sightings.assetId, filter.assetId),
  ];
  return syncDatabase(db)
    .select({
      event: events,
      connectionName: integrationInstances.name,
      clientSighting: sightings.id,
      hostname: sightings.hostname,
      mac: sightings.mac,
      assetName: inventoryAssets.name,
      assetUid: inventoryAssets.uid,
    })
    .from(events)
    .innerJoin(integrationInstances, eq(integrationInstances.id, events.connectionId))
    .leftJoin(sightings, eq(sightings.id, events.sightingId))
    .leftJoin(inventoryAssets, listedRecord)
    .where(and(...where))
    .orderBy(desc(events.lastAt), desc(events.id))
    .limit(limit)
    .all()
    .flatMap((row): NetworkEventEntry[] => {
      const { event } = row;
      const kind = NETWORK_EVENT_KINDS.find((item) => item === event.kind);
      if (!kind) return [];
      return [
        {
          type: 'change',
          id: `change-${event.id}`,
          at: event.at,
          since: event.since,
          lastAt: event.lastAt,
          changes: event.changes,
          kind,
          present: event.present,
          source: { connectionId: event.connectionId, name: row.connectionName },
          client:
            row.clientSighting === null
              ? null
              : {
                  name: row.assetName ?? row.hostname ?? row.mac,
                  deviceUid: row.assetUid,
                },
          fromAccessPoint: event.fromAccessPointName ?? event.fromAccessPointKey,
          toAccessPoint: event.toAccessPointName ?? event.toAccessPointKey,
        },
      ];
    });
}

type Period = typeof periods.$inferSelect;
type Stretch = { at: number; until: number | null; stretches: number; failure: string | null };

/** Joins stretches separated by less than `within`, so a flapping source is one entry. */
function joined(list: Stretch[], within: number) {
  const result: Stretch[] = [];
  for (const next of list) {
    const held = result.at(-1);
    if (held && held.until !== null && next.at - held.until <= within) {
      held.until = next.until;
      held.stretches += next.stretches;
      held.failure = next.failure ?? held.failure;
    } else result.push({ ...next });
  }
  return result;
}

/**
 * The time no reading covers, from the first attempt still kept. A single missed reading is not a
 * gap: the next one is close enough to compare with.
 */
function unread(rows: Period[], now: number): Stretch[] {
  if (rows.length === 0) return [];
  const reads = rows.filter((row) => row.failure === null);
  // Latest first, so the reason shown is the newest one heard during the gap.
  const failures = rows.filter((row) => row.failure !== null);
  failures.sort((a, b) => b.startAt - a.startAt);
  const gaps: { at: number; until: number | null }[] = [];
  let cursor = Math.min(...rows.map((row) => row.startAt));
  for (const read of reads) {
    if (read.startAt - cursor > MAX_GAP_MS) gaps.push({ at: cursor, until: read.startAt });
    cursor = Math.max(cursor, read.endAt);
  }
  if (now - cursor > MAX_GAP_MS) gaps.push({ at: cursor, until: null });
  const reasonOf = (gap: { at: number; until: number | null }) =>
    failures.find((row) => row.endAt >= gap.at && row.startAt <= (gap.until ?? now))?.failure ??
    null;
  return joined(
    gaps.map(({ at, until }) => ({ at, until, stretches: 1, failure: reasonOf({ at, until }) })),
    FLAP_MS,
  );
}

function incomplete(rows: Period[], now: number): Stretch[] {
  const reads = rows.filter((row) => row.failure === null);
  const latest = reads.at(-1);
  return joined(
    reads
      .filter((row) => row.partial)
      .map((row) => ({
        at: row.startAt,
        until: row === latest && now - row.endAt <= MAX_GAP_MS ? null : row.endAt,
        stretches: 1,
        failure: null,
      })),
    FLAP_MS,
  );
}

/**
 * The stretches that can speak about the period: those reaching it and, so that a gap coming into it
 * keeps its start and reason, the last reading before it and what was attempted since. A source
 * read every minute keeps thirty days of these, too many to load for a shorter period.
 */
function periodsReaching(db: DatabaseSync, connectionId: number, generation: number, from: number) {
  const store = syncDatabase(db);
  const held = and(eq(periods.connectionId, connectionId), eq(periods.generation, generation));
  const before = store
    .select({ end: max(periods.endAt) })
    .from(periods)
    .where(and(held, isNull(periods.failure), lt(periods.endAt, from)))
    .get();
  return {
    since:
      store
        .select({ at: min(periods.startAt) })
        .from(periods)
        .where(held)
        .get()?.at ?? null,
    rows: store
      .select()
      .from(periods)
      .where(and(held, gte(periods.endAt, before?.end ?? 0)))
      .orderBy(periods.startAt, periods.id)
      .all(),
  };
}

function sourceHistory(db: DatabaseSync, collects: Collects, now: number, from: number) {
  const store = syncDatabase(db);
  const policies = new Map(
    store
      .select()
      .from(sources)
      .all()
      .map((row) => [row.connectionId, row]),
  );
  const listed: NetworkEventSource[] = [];
  const gaps: NetworkEventEntry[] = [];
  for (const connection of store
    .select()
    .from(integrationInstances)
    .orderBy(integrationInstances.name, integrationInstances.id)
    .all()) {
    const policy = policies.get(connection.id);
    const consented = policy?.individual ?? false;
    if (!consented && !collects(connection.type)) continue;
    const { since, rows } = consented
      ? periodsReaching(db, connection.id, policy!.generation, from)
      : { since: null, rows: [] };
    const source = { connectionId: connection.id, name: connection.name };
    listed.push({ ...source, consented, since });
    for (const [kind, stretches] of [
      ['unread', unread(rows, now)],
      ['incomplete', incomplete(rows, now)],
    ] as const)
      for (const stretch of stretches) {
        if ((stretch.until ?? now) < from) continue;
        gaps.push({
          type: 'gap',
          id: `${kind}-${connection.id}-${stretch.at}`,
          at: stretch.at,
          until: stretch.until,
          kind,
          failure: NETWORK_READ_FAILURES.find((item) => item === stretch.failure) ?? null,
          stretches: stretch.stretches,
          source,
        });
      }
  }
  return { listed, gaps };
}

/**
 * The monitors a filter leaves, null for all of them: those of one record, the references marked
 * today as outside the network, or both.
 */
function chosenMonitors(db: DatabaseSync, assetId: number | null, external: boolean) {
  const linked =
    assetId === null
      ? null
      : syncDatabase(db)
          .select({ id: inventoryMonitorLinks.monitorId })
          .from(inventoryMonitorLinks)
          .where(eq(inventoryMonitorLinks.assetId, assetId))
          .all()
          .map((row) => row.id);
  if (!external) return linked;
  const references = connectivityReferences(db).flatMap(({ monitor, kind }) =>
    kind === 'external' ? [monitor.id] : [],
  );
  return linked ? references.filter((id) => linked.includes(id)) : references;
}

/** The monitor's incidents and measurement failures. */
function monitoring(
  db: DatabaseSync,
  from: number,
  to: number,
  monitorIds: number[] | null,
  limit: number,
): NetworkEventEntry[] {
  if (monitorIds?.length === 0) return [];
  return [
    ...incidentsBetween(db, from, to, monitorIds, limit).map(
      ({ incident, name, hasService, isHeartbeat }): NetworkEventEntry => ({
        type: 'incident',
        id: `incident-${incident.id}`,
        at: incident.startedAt,
        name,
        hasService,
        isHeartbeat,
        incident,
      }),
    ),
    ...measurementFailuresBetween(db, from, to, monitorIds, limit).map(
      (item): NetworkEventEntry => ({
        type: 'measurement',
        id: `measurement-${item.id}`,
        at: item.startedAt,
        until: item.endedAt,
        reason: item.reason,
        failing: item.failing,
        measured: item.measured,
        remote: item.remote,
      }),
    ),
  ];
}

function devices(db: DatabaseSync) {
  const types = deviceTypes(db);
  return syncDatabase(db)
    .select({
      id: inventoryAssets.id,
      uid: inventoryAssets.uid,
      name: inventoryAssets.name,
      icon: inventoryDevices.icon,
    })
    .from(inventoryDevices)
    .innerJoin(inventoryAssets, eq(inventoryAssets.id, inventoryDevices.assetId))
    .where(isNull(inventoryAssets.archivedAt))
    .orderBy(inventoryAssets.name, inventoryAssets.uid)
    .all()
    .map(({ id, ...row }) => Object.assign(row, { deviceType: types.get(id) ?? null }));
}

function deviceId(db: DatabaseSync, uid: string) {
  const row = assetRow(db, uid);
  if (!deviceProfile(db, row.id)) throw new InventoryError('inventory-not-found');
  return row.id;
}

/** The latest moment an entry speaks for, which is where it sits. A gap still open comes first. */
function positionOf(entry: NetworkEventEntry) {
  if (entry.type === 'change') return entry.lastAt;
  return entry.type === 'gap' ? (entry.until ?? Number.MAX_SAFE_INTEGER) : entry.at;
}

export function listNetworkEvents(
  db: DatabaseSync,
  collects: Collects,
  query: NetworkEventsQuery,
  now = Date.now(),
): NetworkEvents {
  purgeSightings(db, now);
  const from = now - PERIOD_MS[query.period];
  const assetId = query.device ? deviceId(db, query.device) : null;
  const one = query.limit + 1;
  const history = sourceHistory(db, collects, now, from);
  const { category } = query;
  const monitored =
    category === undefined || category === 'connectivity' || isIncidentCategory(category);
  const entries: NetworkEventEntry[] = [
    ...changes(db, now, from, { category, assetId }, one),
    // A gap of a source qualifies what sources report, so no filter of theirs hides one. Incidents
    // do not come from sources: their gaps are the measurement failures listed with them.
    ...(isIncidentCategory(category) ? [] : history.gaps),
    ...(monitored
      ? monitoring(db, from, now, chosenMonitors(db, assetId, category === 'internet'), one)
      : []),
  ];
  entries.sort((a, b) => positionOf(b) - positionOf(a) || a.id.localeCompare(b.id));
  return {
    from,
    to: now,
    entries: entries.slice(0, query.limit),
    truncated: entries.length > query.limit,
    sources: history.listed,
    devices: devices(db),
  };
}
