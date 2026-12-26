/**
 * Turns consecutive readings of a source into changes. Only two readings close enough in time are
 * compared, so a stopped collector leaves a gap and never a wave of disconnections. A client that
 * is no longer listed counts as gone only when two complete readings in a row agree and still list
 * the access point it was on.
 */
import type { DatabaseSync } from 'node:sqlite';
import { and, desc, eq, isNotNull, isNull, lt } from 'drizzle-orm';
import {
  inventoryDeviceSightings,
  inventoryDeviceSources,
  networkEvents,
  networkEventStates,
  networkSourcePeriods,
  syncDatabase,
} from '@homora/db';
import type { NetworkClientsReading } from '@homora/integrations/backend';
import {
  NETWORK_EVENT_LIMITS,
  type AccessPointState,
  type NetworkEventKind,
  type NetworkReadFailure,
  type NetworkReadingGap,
} from '@homora/shared';
import { atomically } from '../../../core/atomically.js';

const events = networkEvents;
const states = networkEventStates;
const periods = networkSourcePeriods;
const sightings = inventoryDeviceSightings;
const sources = inventoryDeviceSources;

const MAX_GAP_MS = NETWORK_EVENT_LIMITS.maxGapSeconds * 1000;
const FLAP_MS = NETWORK_EVENT_LIMITS.flapSeconds * 1000;

/** Missing names leave the client list itself whole; every other gap may hide a client. */
const HARMLESS_GAPS: ReadonlySet<NetworkReadingGap> = new Set([
  'leases-unavailable',
  'measures-unavailable',
]);

/** An access point that says so cannot speak for its clients: they are unknown, not gone. */
const UNREACHABLE: ReadonlySet<AccessPointState> = new Set([
  'disconnected',
  'heartbeat-missed',
  'isolated',
  'pending',
]);

type State = typeof states.$inferSelect;
type EventRow = typeof events.$inferSelect;
type Client = NetworkClientsReading['clients'][number];

export type ReadingForEvents = {
  connectionId: number;
  generation: number;
  observedAt: number;
  clients: readonly Client[];
  accessPoints: NetworkClientsReading['accessPoints'];
  /** Every gap of the reading, those the host added included. */
  gaps: readonly NetworkReadingGap[];
};

/** Retention of everything here; readers also apply it, between two purges. */
export function purgeNetworkEvents(db: DatabaseSync, now = Date.now()) {
  const store = syncDatabase(db);
  const identifiable = now - NETWORK_EVENT_LIMITS.clientHistoryMs;
  const sourceHistory = now - NETWORK_EVENT_LIMITS.sourceHistoryMs;
  store
    .delete(events)
    .where(and(isNotNull(events.sightingId), lt(events.lastAt, identifiable)))
    .run();
  store.delete(events).where(lt(events.lastAt, sourceHistory)).run();
  // A client's state names it; an access point's lasts as long as the changes it is compared for.
  store
    .delete(states)
    .where(and(eq(states.subject, 'client'), lt(states.seenAt, identifiable)))
    .run();
  store.delete(states).where(lt(states.seenAt, sourceHistory)).run();
  store.delete(periods).where(lt(periods.endAt, sourceHistory)).run();
}

/** With the consent gone, or the connection changed, none of it is kept. */
export function eraseNetworkEvents(db: DatabaseSync, connectionId?: number) {
  const store = syncDatabase(db);
  for (const table of [events, states, periods])
    store
      .delete(table)
      .where(connectionId === undefined ? undefined : eq(table.connectionId, connectionId))
      .run();
}

const consented = (db: DatabaseSync, connectionId: number, generation: number) => {
  const policy = syncDatabase(db)
    .select()
    .from(sources)
    .where(eq(sources.connectionId, connectionId))
    .get();
  return policy?.individual === true && policy.generation === generation;
};

const latestPeriod = (db: DatabaseSync, connectionId: number, generation: number, ok: boolean) =>
  syncDatabase(db)
    .select()
    .from(periods)
    .where(
      and(
        eq(periods.connectionId, connectionId),
        eq(periods.generation, generation),
        ok ? isNull(periods.failure) : isNotNull(periods.failure),
      ),
    )
    .orderBy(desc(periods.endAt), desc(periods.id))
    .limit(1)
    .get();

/** An attempt that read nothing. It says why a gap exists; it never says anything left. */
export function recordSourceFailure(
  db: DatabaseSync,
  connectionId: number,
  generation: number,
  attemptedAt: number,
  failure: NetworkReadFailure,
) {
  atomically(db, () => {
    if (!consented(db, connectionId, generation)) return;
    const store = syncDatabase(db);
    const held = latestPeriod(db, connectionId, generation, false);
    if (held && held.failure === failure && attemptedAt - held.endAt <= MAX_GAP_MS) {
      if (attemptedAt > held.endAt)
        store.update(periods).set({ endAt: attemptedAt }).where(eq(periods.id, held.id)).run();
      return;
    }
    store
      .insert(periods)
      .values({ connectionId, generation, startAt: attemptedAt, endAt: attemptedAt, failure })
      .run();
  });
}

type Change = {
  connectionId: number;
  sightingId: number | null;
  at: number;
  since: number;
};

const recordOf = (db: DatabaseSync, sightingId: number | null) =>
  sightingId === null
    ? null
    : (syncDatabase(db)
        .select({ assetId: sightings.assetId })
        .from(sightings)
        .where(eq(sightings.id, sightingId))
        .get()?.assetId ?? null);

/**
 * The event a change may be folded into. Folding moves the entry to the change's sighting, so never
 * across a link or unlink: erasing a record must still reach what was seen while it was linked.
 */
function recentEvent(db: DatabaseSync, id: number | null, change: Change): EventRow | undefined {
  if (id === null) return undefined;
  const held = syncDatabase(db).select().from(events).where(eq(events.id, id)).get();
  return held &&
    change.at - held.lastAt <= FLAP_MS &&
    recordOf(db, held.sightingId) === recordOf(db, change.sightingId)
    ? held
    : undefined;
}

const insertEvent = (db: DatabaseSync, values: typeof events.$inferInsert) =>
  Number(syncDatabase(db).insert(events).values(values).run().lastInsertRowid);

/** Connected or gone, up or down. Opposite changes close together stay one event. */
function presenceChange(
  db: DatabaseSync,
  previousId: number | null,
  change: Change,
  present: boolean,
  accessPoint?: { key: string; name: string | null },
) {
  const held = recentEvent(db, previousId, change);
  const kinds: [NetworkEventKind, NetworkEventKind, NetworkEventKind] = accessPoint
    ? ['ap-online', 'ap-offline', 'ap-intermittent']
    : ['connected', 'left', 'intermittent'];
  if (held) {
    syncDatabase(db)
      .update(events)
      .set({
        kind: kinds[2],
        present,
        lastAt: change.at,
        changes: held.changes + 1,
        sightingId: change.sightingId,
      })
      .where(eq(events.id, held.id))
      .run();
    return held.id;
  }
  return insertEvent(db, {
    ...change,
    kind: kinds[present ? 0 : 1],
    present,
    lastAt: change.at,
    toAccessPointKey: accessPoint?.key ?? null,
    toAccessPointName: accessPoint?.name ?? null,
  });
}

/** Back and forth between the same two access points stays one event. */
function roamChange(
  db: DatabaseSync,
  previousId: number | null,
  change: Change,
  from: { key: string; name: string | null },
  to: { id: string; name: string | null },
) {
  const held = recentEvent(db, previousId, change);
  const points = {
    fromAccessPointKey: from.key,
    fromAccessPointName: from.name,
    toAccessPointKey: to.id,
    toAccessPointName: to.name,
  };
  const pair = new Set([from.key, to.id]);
  const samePair = [held?.fromAccessPointKey, held?.toAccessPointKey].every(
    (key) => typeof key === 'string' && pair.has(key),
  );
  if (held && samePair) {
    syncDatabase(db)
      .update(events)
      .set({
        ...points,
        lastAt: change.at,
        changes: held.changes + 1,
        sightingId: change.sightingId,
      })
      .where(eq(events.id, held.id))
      .run();
    return held.id;
  }
  return insertEvent(db, {
    ...change,
    ...points,
    kind: 'roamed',
    present: true,
    lastAt: change.at,
  });
}

type Step = {
  db: DatabaseSync;
  reading: ReadingForEvents;
  /** When the source was last read, if close enough to compare with. */
  previousAt: number | null;
  /** The previous reading was close and complete, so what it did not list was not there. */
  knewAll: boolean;
};

const saveState = (db: DatabaseSync, state: State) => {
  const { connectionId, subject, externalId, ...values } = state;
  syncDatabase(db)
    .insert(states)
    .values({ connectionId, subject, externalId, ...values })
    .onConflictDoUpdate({
      target: [states.connectionId, states.subject, states.externalId],
      set: values,
    })
    .run();
};

const blankState = (
  connectionId: number,
  subject: State['subject'],
  externalId: string,
): State => ({
  connectionId,
  subject,
  externalId,
  sightingId: null,
  present: false,
  accessPointKey: null,
  accessPointName: null,
  seenAt: 0,
  missedAt: null,
  presenceEventId: null,
  roamEventId: null,
});

function listedClient(step: Step, client: Client, sightingId: number, held: State | undefined) {
  const { db, reading, previousAt, knewAll } = step;
  const { connectionId, observedAt: at } = reading;
  const state = held ?? blankState(connectionId, 'client', client.id);
  // A wireless client may be listed without its access point for a reading; a cabled one has none.
  const kept = state.present && client.linkType !== 'wired';
  const next: State = {
    ...state,
    sightingId,
    present: true,
    accessPointKey: client.accessPoint?.id ?? (kept ? state.accessPointKey : null),
    accessPointName: client.accessPoint
      ? client.accessPoint.name
      : kept
        ? state.accessPointName
        : null,
    seenAt: at,
    missedAt: null,
  };
  const change = { connectionId, sightingId, at };
  if (previousAt !== null && !state.present) {
    // Known as gone, or new to a source whose last reading listed everyone.
    if (held || knewAll)
      next.presenceEventId = presenceChange(
        db,
        state.presenceEventId,
        { ...change, since: previousAt },
        true,
      );
  } else if (
    previousAt !== null &&
    client.accessPoint &&
    state.accessPointKey &&
    client.accessPoint.id !== state.accessPointKey
  )
    next.roamEventId = roamChange(
      db,
      state.roamEventId,
      { ...change, since: state.seenAt },
      { key: state.accessPointKey, name: state.accessPointName },
      client.accessPoint,
    );
  saveState(db, next);
}

/** A connected client this reading does not list as connected. */
function unlistedClient(step: Step, state: State, complete: boolean) {
  const { db, reading } = step;
  const point = reading.accessPoints?.find((item) => item.id === state.accessPointKey);
  // A radio or access point that dropped out of the list says as little as one reported cut off.
  const silent = state.accessPointKey !== null && (!point || UNREACHABLE.has(point.status));
  if (!complete || silent) {
    if (state.missedAt !== null) saveState(db, { ...state, missedAt: null });
    return;
  }
  if (state.missedAt === null) {
    saveState(db, { ...state, missedAt: reading.observedAt });
    return;
  }
  saveState(db, {
    ...state,
    present: false,
    seenAt: reading.observedAt,
    missedAt: null,
    presenceEventId: presenceChange(
      db,
      state.presenceEventId,
      {
        connectionId: reading.connectionId,
        sightingId: state.sightingId,
        at: state.missedAt,
        since: state.seenAt,
      },
      false,
    ),
  });
}

function accessPointStates(step: Step, held: Map<string, State>) {
  const { db, reading, previousAt } = step;
  const { connectionId, observedAt: at } = reading;
  for (const point of reading.accessPoints ?? []) {
    const up = point.status === 'connected';
    if (!up && point.status !== 'disconnected' && point.status !== 'heartbeat-missed') continue;
    const state = held.get(point.id) ?? blankState(connectionId, 'access-point', point.id);
    const next: State = { ...state, present: up, accessPointName: point.name, seenAt: at };
    if (previousAt !== null && held.has(point.id) && state.present !== up)
      next.presenceEventId = presenceChange(
        db,
        state.presenceEventId,
        { connectionId, sightingId: null, at, since: state.seenAt },
        up,
        { key: point.id, name: point.name },
      );
    saveState(db, next);
  }
}

const statesOf = (db: DatabaseSync, connectionId: number) =>
  syncDatabase(db).select().from(states).where(eq(states.connectionId, connectionId)).all();

/** Called after the sightings of the same reading were stored, under the same consent. */
export function recordTransitions(db: DatabaseSync, reading: ReadingForEvents) {
  const { connectionId, generation, observedAt, clients } = reading;
  atomically(db, () => {
    if (!consented(db, connectionId, generation)) return;
    const store = syncDatabase(db);
    const previous = latestPeriod(db, connectionId, generation, true);
    // The same reading again, or a late one, changes nothing.
    if (previous && observedAt <= previous.endAt) return;
    const continuous =
      previous !== undefined && !previous.closed && observedAt - previous.endAt <= MAX_GAP_MS;
    if (!continuous) store.delete(states).where(eq(states.connectionId, connectionId)).run();
    const held = statesOf(db, connectionId);
    const listed = clients.filter((client) => client.online);
    // A source that suddenly lists nobody is more likely cut off than empty.
    const emptied =
      listed.length === 0 &&
      held.filter((state) => state.subject === 'client' && state.present).length > 1;
    const complete = !emptied && reading.gaps.every((gap) => HARMLESS_GAPS.has(gap));
    const step: Step = {
      db,
      reading,
      previousAt: continuous ? previous.endAt : null,
      knewAll: continuous && !previous.partial,
    };
    const open = new Map(
      store
        .select({ id: sightings.id, externalId: sightings.externalId })
        .from(sightings)
        .where(and(eq(sightings.connectionId, connectionId), isNull(sightings.endedAt)))
        .all()
        .map((row) => [row.externalId, row.id]),
    );
    const byId = (subject: State['subject']) =>
      new Map(
        held.filter((item) => item.subject === subject).map((item) => [item.externalId, item]),
      );
    const known = byId('client');
    for (const client of listed) {
      const sightingId = open.get(client.id);
      // One Homora does not hold, past the waiting limit, is not followed either.
      if (sightingId !== undefined) listedClient(step, client, sightingId, known.get(client.id));
    }
    const present = new Set(listed.map((client) => client.id));
    for (const state of known.values())
      if (state.present && !present.has(state.externalId))
        unlistedClient(
          step,
          { ...state, sightingId: open.get(state.externalId) ?? state.sightingId },
          complete,
        );
    accessPointStates(step, byId('access-point'));
    if (continuous && previous.partial === !complete)
      store.update(periods).set({ endAt: observedAt }).where(eq(periods.id, previous.id)).run();
    else
      store
        .insert(periods)
        .values({
          connectionId,
          generation,
          startAt: observedAt,
          endAt: observedAt,
          partial: !complete,
        })
        .run();
  });
}
