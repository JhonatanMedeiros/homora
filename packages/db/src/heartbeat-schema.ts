import { sql } from 'drizzle-orm';
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';
import { monitors, services } from './core-schema.js';
import { serviceIncidents } from './monitoring-schema.js';

/** Passive heartbeat configuration; the credential is stored only as a hash. */
export const heartbeats = sqliteTable('heartbeats', {
  monitorId: integer('monitor_id')
    .primaryKey()
    .references(() => monitors.id, { onDelete: 'cascade' }),
  serviceId: integer('service_id').references(() => services.id, { onDelete: 'set null' }),
  schedule: text('schedule').notNull(),
  timezone: text('timezone').notNull(),
  toleranceMs: integer('tolerance_ms').notNull(),
  maxRuntimeMs: integer('max_runtime_ms'),
  tokenHash: text('token_hash').notNull(),
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
  generation: integer('generation').notNull().default(1),
  activatedAt: integer('activated_at').notNull(),
  nextAt: integer('next_at').notNull(),
  lastScheduledAt: integer('last_scheduled_at'),
  evaluatedAt: integer('evaluated_at').notNull(),
  maintenanceUntil: integer('maintenance_until'),
  maintenanceSince: integer('maintenance_since'),
});

export const heartbeatOccurrences = sqliteTable(
  'heartbeat_occurrences',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    monitorId: integer('monitor_id')
      .notNull()
      .references(() => heartbeats.monitorId, { onDelete: 'cascade' }),
    generation: integer('generation').notNull(),
    scheduledAt: integer('scheduled_at').notNull(),
    acceptsFrom: integer('accepts_from').notNull(),
    deadline: integer('deadline').notNull(),
    satisfiedAt: integer('satisfied_at'),
    expiredAt: integer('expired_at'),
  },
  (t) => [
    uniqueIndex('heartbeat_occurrence_identity_idx').on(t.monitorId, t.generation, t.scheduledAt),
    index('heartbeat_occurrence_deadline_idx').on(t.monitorId, t.deadline),
  ],
);

export const heartbeatRuns = sqliteTable(
  'heartbeat_runs',
  {
    monitorId: integer('monitor_id')
      .notNull()
      .references(() => heartbeats.monitorId, { onDelete: 'cascade' }),
    runId: text('run_id').notNull(),
    startedAt: integer('started_at').notNull(),
    deadline: integer('deadline').notNull(),
    finishedAt: integer('finished_at'),
    outcome: text('outcome'),
  },
  (t) => [
    primaryKey({ columns: [t.monitorId, t.runId] }),
    index('heartbeat_runs_deadline_idx').on(t.monitorId, t.deadline),
  ],
);

export const heartbeatEvents = sqliteTable(
  'heartbeat_events',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    monitorId: integer('monitor_id')
      .notNull()
      .references(() => heartbeats.monitorId, { onDelete: 'cascade' }),
    eventId: text('event_id').notNull(),
    fingerprint: text('fingerprint').notNull(),
    type: text('type').notNull(),
    runId: text('run_id'),
    message: text('message'),
    receivedAt: integer('received_at').notNull(),
    occurredAt: integer('occurred_at').notNull(),
    stale: integer('stale', { mode: 'boolean' }).notNull().default(false),
    duringMaintenance: integer('during_maintenance', { mode: 'boolean' }).notNull().default(false),
    occurrenceId: integer('occurrence_id').references(() => heartbeatOccurrences.id, {
      onDelete: 'set null',
    }),
  },
  (t) => [
    uniqueIndex('heartbeat_events_idempotency_idx').on(t.monitorId, t.eventId),
    index('heartbeat_events_time_idx').on(t.monitorId, t.receivedAt),
  ],
);

/** Active causes are independent, so recovery of one run cannot hide another failure. */
export const heartbeatConditions = sqliteTable(
  'heartbeat_conditions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    monitorId: integer('monitor_id')
      .notNull()
      .references(() => heartbeats.monitorId, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    key: text('key').notNull(),
    startedAt: integer('started_at').notNull(),
    occurrenceAt: integer('occurrence_at'),
    effectiveAt: integer('effective_at').notNull(),
    clearedAt: integer('cleared_at'),
  },
  (t) => [
    uniqueIndex('heartbeat_condition_key_idx').on(t.monitorId, t.kind, t.key),
    index('heartbeat_condition_active_idx').on(t.monitorId, t.clearedAt),
  ],
);

export const heartbeatEpisodes = sqliteTable(
  'heartbeat_episodes',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    monitorId: integer('monitor_id')
      .notNull()
      .references(() => heartbeats.monitorId, { onDelete: 'cascade' }),
    incidentId: integer('incident_id')
      .notNull()
      .references(() => serviceIncidents.id, { onDelete: 'cascade' }),
    startedAt: integer('started_at').notNull(),
    endedAt: integer('ended_at'),
    manuallyResolvedAt: integer('manually_resolved_at'),
    manuallyResolvedBy: text('manually_resolved_by'),
  },
  (t) => [
    uniqueIndex('heartbeat_open_episode_idx')
      .on(t.monitorId)
      .where(sql`${t.endedAt} IS NULL`),
  ],
);

/** Causal watermarks remain even when individual event messages expire. */
export const heartbeatEventOrder = sqliteTable(
  'heartbeat_event_order',
  {
    monitorId: integer('monitor_id')
      .notNull()
      .references(() => heartbeats.monitorId, { onDelete: 'cascade' }),
    scope: text('scope').notNull(),
    occurredAt: integer('occurred_at').notNull(),
    rank: integer('rank').notNull(),
  },
  (table) => [primaryKey({ columns: [table.monitorId, table.scope] })],
);
