/**
 * What changed on the network. Three things are kept apart: when each source was actually read
 * (anything outside is unknown), what the next reading is compared with, and the changes seen.
 * Client rows hang from a sighting, so whatever removes the sighting removes them too.
 */
import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { integrationInstances } from './core-schema.js';
import { inventoryDeviceSightings } from './inventory-schema.js';

const connectionId = () =>
  integer('connection_id')
    .notNull()
    .references(() => integrationInstances.id, { onDelete: 'cascade' });
const sightingId = () =>
  integer('sighting_id').references(() => inventoryDeviceSightings.id, { onDelete: 'cascade' });

/** A stretch of consecutive readings of one source, or of consecutive failed attempts. */
export const networkSourcePeriods = sqliteTable(
  'network_source_periods',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    connectionId: connectionId(),
    generation: integer('generation').notNull(),
    startAt: integer('start_at').notNull(),
    endAt: integer('end_at').notNull(),
    /** Null for readings; otherwise why the attempts read nothing. */
    failure: text('failure'),
    /** The readings did not cover every client, so a missing one says nothing. */
    partial: integer('partial', { mode: 'boolean' }).notNull().default(false),
    /** History was erased during the period: the next reading is not compared with it. */
    closed: integer('closed', { mode: 'boolean' }).notNull().default(false),
  },
  (table) => [
    index('network_source_periods_connection_idx').on(table.connectionId, table.endAt),
    index('network_source_periods_expiry_idx').on(table.endAt),
  ],
);

/** The last state of a client or access point, which the next reading is compared with. */
export const networkEventStates = sqliteTable(
  'network_event_states',
  {
    connectionId: connectionId(),
    subject: text('subject', { enum: ['client', 'access-point'] }).notNull(),
    externalId: text('external_id').notNull(),
    sightingId: sightingId(),
    /** A client listed as connected, or an access point reported up. */
    present: integer('present', { mode: 'boolean' }).notNull(),
    accessPointKey: text('access_point_key'),
    accessPointName: text('access_point_name'),
    /** When a reading last gave this state. */
    seenAt: integer('seen_at').notNull(),
    /** The first complete reading that no longer listed a connected client. */
    missedAt: integer('missed_at'),
    /** The latest events, which a quick opposite change is folded into. */
    presenceEventId: integer('presence_event_id'),
    roamEventId: integer('roam_event_id'),
  },
  (table) => [
    primaryKey({ columns: [table.connectionId, table.subject, table.externalId] }),
    index('network_event_states_sighting_idx').on(table.sightingId),
    index('network_event_states_expiry_idx').on(table.seenAt),
  ],
);

export const networkEvents = sqliteTable(
  'network_events',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    connectionId: connectionId(),
    /** Null for an access point, which is not a client. */
    sightingId: sightingId(),
    kind: text('kind').notNull(),
    /** Connected, or up, after the latest change. */
    present: integer('present', { mode: 'boolean' }).notNull(),
    /** The first reading that showed the change; `since` is the last one that did not. */
    at: integer('at').notNull(),
    since: integer('since').notNull(),
    lastAt: integer('last_at').notNull(),
    changes: integer('changes').notNull().default(1),
    fromAccessPointKey: text('from_access_point_key'),
    fromAccessPointName: text('from_access_point_name'),
    toAccessPointKey: text('to_access_point_key'),
    toAccessPointName: text('to_access_point_name'),
  },
  (table) => [
    index('network_events_time_idx').on(table.lastAt),
    index('network_events_sighting_idx').on(table.sightingId),
    index('network_events_connection_idx').on(table.connectionId, table.lastAt),
  ],
);
