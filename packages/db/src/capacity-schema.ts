import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';
import { notificationChannels } from './monitoring-schema.js';

/** A generation is a stable source/resource/metric identity with consistent units and semantics. */
export const capacitySeries = sqliteTable(
  'capacity_series',
  {
    id: text('id').primaryKey(),
    sourceKind: text('source_kind').notNull(),
    sourceId: text('source_id').notNull(),
    resourceKey: text('resource_key').notNull(),
    resourceName: text('resource_name').notNull(),
    metric: text('metric').notNull(),
    unit: text('unit').notNull(),
    generation: integer('generation').notNull(),
    intervalMs: integer('interval_ms').notNull(),
    createdAt: integer('created_at').notNull(),
    retiredAt: integer('retired_at'),
    lastAttemptAt: integer('last_attempt_at'),
    lastAttemptStatus: text('last_attempt_status'),
    // Retain the binding if a monitor is deleted, so suppression fails closed until reviewed.
    maintenanceServiceId: integer('maintenance_service_id'),
    hourlyThrough: integer('hourly_through'),
    dailyThrough: integer('daily_through'),
  },
  (t) => [
    uniqueIndex('capacity_series_identity_idx').on(
      t.sourceKind,
      t.sourceId,
      t.resourceKey,
      t.metric,
      t.generation,
    ),
    check('capacity_series_interval_check', sql`${t.intervalMs} > 0`),
  ],
);

/** Only valid numeric observations are stored. A missing sample is represented by a gap. */
export const capacitySamples = sqliteTable(
  'capacity_samples',
  {
    seriesId: text('series_id')
      .notNull()
      .references(() => capacitySeries.id, { onDelete: 'cascade' }),
    observedAt: integer('observed_at').notNull(),
    receivedAt: integer('received_at').notNull(),
    used: real('used').notNull(),
    total: real('total').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.seriesId, t.observedAt] }),
    index('capacity_samples_time_idx').on(t.observedAt),
    check('capacity_samples_values_check', sql`${t.used} >= 0 AND ${t.total} > 0`),
  ],
);

export const capacityBuckets = sqliteTable(
  'capacity_buckets',
  {
    seriesId: text('series_id')
      .notNull()
      .references(() => capacitySeries.id, { onDelete: 'cascade' }),
    resolutionMs: integer('resolution_ms').notNull(),
    startAt: integer('start_at').notNull(),
    count: integer('count').notNull(),
    expected: integer('expected').notNull(),
    min: real('min').notNull(),
    max: real('max').notNull(),
    usedSum: real('used_sum').notNull(),
    totalSum: real('total_sum').notNull(),
    minTotal: real('min_total').notNull(),
    maxTotal: real('max_total').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.seriesId, t.resolutionMs, t.startAt] }),
    index('capacity_buckets_time_idx').on(t.resolutionMs, t.startAt),
    check(
      'capacity_buckets_coverage_check',
      sql`${t.resolutionMs} > 0 AND ${t.count} > 0 AND ${t.expected} >= ${t.count}`,
    ),
  ],
);

/** Policy and evaluation state are distinct from the measured samples. */
export const capacityRules = sqliteTable('capacity_rules', {
  seriesId: text('series_id')
    .primaryKey()
    .references(() => capacitySeries.id, { onDelete: 'cascade' }),
  policy: text('policy').notNull(),
  state: text('state').notNull(),
  maintenanceState: text('maintenance_state'),
  revision: integer('revision').notNull().default(1),
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(false),
  updatedAt: integer('updated_at').notNull(),
});

/** Hypothetical transitions suppressed during a linked service maintenance window. */
export const capacityMaintenanceEvents = sqliteTable(
  'capacity_maintenance_events',
  {
    id: text('id').primaryKey(),
    seriesId: text('series_id')
      .notNull()
      .references(() => capacitySeries.id, { onDelete: 'cascade' }),
    windowId: integer('window_id').notNull(),
    observedAt: integer('observed_at').notNull(),
    previousSeverity: text('previous_severity').notNull(),
    severity: text('severity').notNull(),
    value: real('value').notNull(),
  },
  (t) => [index('capacity_maintenance_events_time_idx').on(t.seriesId, t.observedAt)],
);

export const capacityIncidents = sqliteTable(
  'capacity_incidents',
  {
    id: text('id').primaryKey(),
    seriesId: text('series_id')
      .notNull()
      .references(() => capacitySeries.id, { onDelete: 'restrict' }),
    ruleRevision: integer('rule_revision').notNull(),
    severity: text('severity').notNull(),
    startedAt: integer('started_at').notNull(),
    endedAt: integer('ended_at'),
    disposition: text('disposition'),
  },
  (t) => [
    index('capacity_incidents_series_time_idx').on(t.seriesId, t.startedAt),
    uniqueIndex('capacity_incidents_one_open_idx')
      .on(t.seriesId)
      .where(sql`${t.endedAt} IS NULL`),
    check('capacity_incidents_severity_check', sql`${t.severity} IN ('attention', 'critical')`),
  ],
);

export const capacityTransitions = sqliteTable(
  'capacity_transitions',
  {
    id: text('id').primaryKey(),
    incidentId: text('incident_id')
      .notNull()
      .references(() => capacityIncidents.id, { onDelete: 'cascade' }),
    severity: text('severity').notNull(),
    observedAt: integer('observed_at').notNull(),
    value: real('value').notNull(),
    threshold: real('threshold').notNull(),
    previousSeverity: text('previous_severity').notNull(),
    deliveredAt: integer('delivered_at'),
  },
  (t) => [
    index('capacity_transitions_pending_idx').on(t.deliveredAt, t.observedAt),
    index('capacity_transitions_incident_time_idx').on(t.incidentId, t.observedAt),
  ],
);

/** One durable delivery per transition and enabled channel; retry state survives restarts. */
export const capacityDeliveries = sqliteTable(
  'capacity_deliveries',
  {
    transitionId: text('transition_id')
      .notNull()
      .references(() => capacityTransitions.id, { onDelete: 'cascade' }),
    channelId: integer('channel_id')
      .notNull()
      .references(() => notificationChannels.id, { onDelete: 'cascade' }),
    attempts: integer('attempts').notNull().default(0),
    nextAttemptAt: integer('next_attempt_at').notNull(),
    status: text('status').notNull().default('pending'),
  },
  (t) => [
    primaryKey({ columns: [t.transitionId, t.channelId] }),
    index('capacity_deliveries_due_idx').on(t.status, t.nextAttemptAt),
    check(
      'capacity_deliveries_status_check',
      sql`${t.status} IN ('pending', 'delivered', 'failed', 'cancelled')`,
    ),
  ],
);

/** Imported settings remain inert until a person maps them to a source. */
export const capacityImports = sqliteTable('capacity_imports', {
  id: text('id').primaryKey(),
  payload: text('payload').notNull().unique(),
  createdAt: integer('created_at').notNull(),
});
