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
import { monitors, services } from './core-schema.js';

/** Notification destinations and Telegram credentials are encrypted with the integration key. */
export const notificationChannels = sqliteTable('notification_channels', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  type: text('type').notNull(),
  secret: text('secret').notNull(),
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
  allowPrivate: integer('allow_private', { mode: 'boolean' }).notNull().default(false),
  includeUrl: integer('include_url', { mode: 'boolean' }).notNull().default(false),
  locale: text('locale').notNull().default('en'),
  createdAt: text('created_at').notNull(),
  lastSentAt: text('last_sent_at'),
  lastError: text('last_error'),
  failures: integer('failures').notNull().default(0),
});

/** One SMTP server is shared by email channels; the password is vault-sealed. */
export const smtpSettings = sqliteTable('smtp_settings', {
  id: integer('id').primaryKey(),
  host: text('host').notNull(),
  port: integer('port').notNull(),
  tlsMode: text('tls_mode').notNull(),
  allowPrivate: integer('allow_private', { mode: 'boolean' }).notNull().default(false),
  username: text('username'),
  password: text('password'),
  fromAddress: text('from_address').notNull(),
});

export const notificationStates = sqliteTable('notification_states', {
  serviceId: integer('service_id')
    .primaryKey()
    .references(() => monitors.id, { onDelete: 'cascade' }),
  state: text('state').notNull(),
});

// Last observations are shared with the separate local MCP process. The service
// signature prevents an old result from being attributed to edited settings.
export const serviceObservations = sqliteTable('service_observations', {
  serviceId: integer('service_id')
    .primaryKey()
    .references(() => monitors.id, { onDelete: 'cascade' }),
  signature: text('signature').notNull(),
  observation: text('observation').notNull(),
});

export const serviceObservationHistory = sqliteTable(
  'service_observation_history',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    serviceId: integer('service_id')
      .notNull()
      .references(() => monitors.id, { onDelete: 'cascade' }),
    signature: text('signature').notNull(),
    observedAt: integer('observed_at').notNull(),
    observation: text('observation').notNull(),
    // Virtual columns read from the JSON so uptime can aggregate on an index without parsing rows.
    status: text('status').generatedAlwaysAs(sql`json_extract(observation, '$.status')`, {
      mode: 'virtual',
    }),
    latencyMs: real('latency_ms').generatedAlwaysAs(sql`json_extract(observation, '$.latencyMs')`, {
      mode: 'virtual',
    }),
  },
  (table) => [
    index('observation_history_uptime_idx').on(
      table.serviceId,
      table.signature,
      table.observedAt,
      table.status,
      table.latencyMs,
    ),
    uniqueIndex('observation_history_service_time_idx').on(
      table.serviceId,
      table.observedAt,
      table.signature,
    ),
    index('observation_history_time_idx').on(table.observedAt),
  ],
);

/**
 * How a service's health is interpreted, kept apart from the probe configuration: changing it
 * never invalidates history (it is not part of the service signature) and, like `is_public`, it
 * is never written by imports or agent proposals. No row means the defaults.
 */
export const serviceMonitorSettings = sqliteTable('service_monitor_settings', {
  serviceId: integer('service_id')
    .primaryKey()
    .references(() => monitors.id, { onDelete: 'cascade' }),
  // Consecutive failed checks before an incident opens and an alert is sent (anti-flapping).
  failureThreshold: integer('failure_threshold').notNull().default(1),
  // Consecutive successful checks before an open incident counts as recovered.
  recoveryThreshold: integer('recovery_threshold').notNull().default(1),
  // An online service slower than this (milliseconds) reads "Degraded"; null disables the state.
  degradedLatencyMs: integer('degraded_latency_ms'),
});

/**
 * Periods in which a service was considered down, derived from its checks. An incident is open
 * while `ended_at` is null. `started_at` is the first failed check of the streak, not the moment
 * the failure threshold was reached. Reasons come from the monitor's own vocabulary, never from
 * the response body. `manual` incidents are reported by a person (ADR 0044): their reason is the
 * fixed `manual`, they never count as downtime and only a `resolved` update closes them.
 */
export const serviceIncidents = sqliteTable(
  'service_incidents',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    serviceId: integer('service_id')
      .notNull()
      .references(() => monitors.id, { onDelete: 'cascade' }),
    startedAt: integer('started_at').notNull(),
    endedAt: integer('ended_at'),
    reason: text('reason').notNull(),
    httpStatus: integer('http_status'),
    failedChecks: integer('failed_checks').notNull().default(1),
    /** `automatic` (opened and closed by the monitor) or `manual`; checked by the application. */
    origin: text('origin').notNull().default('automatic'),
  },
  (table) => [
    index('service_incidents_service_idx').on(table.serviceId, table.startedAt),
    index('service_incidents_started_idx').on(table.startedAt),
    index('service_incidents_ended_idx').on(table.endedAt),
    uniqueIndex('service_incidents_open_manual_idx')
      .on(table.serviceId)
      .where(sql`${table.origin} = 'manual' AND ${table.endedAt} IS NULL`),
  ],
);

/**
 * What a person (or an approved agent proposal) wrote about an incident. Plain text, never
 * rendered as markup. Only rows with `is_public` reach the public status page.
 */
export const incidentUpdates = sqliteTable(
  'incident_updates',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    incidentId: integer('incident_id')
      .notNull()
      .references(() => serviceIncidents.id, { onDelete: 'cascade' }),
    phase: text('phase').notNull(),
    message: text('message').notNull(),
    isPublic: integer('is_public', { mode: 'boolean' }).notNull().default(false),
    /** Audit actor form: `user:<id>` or `agent:<id>`. */
    author: text('author').notNull(),
    createdAt: integer('created_at').notNull(),
    editedAt: integer('edited_at'),
  },
  (table) => [
    index('incident_updates_incident_idx').on(table.incidentId, table.createdAt),
    check(
      'incident_updates_phase',
      sql`${table.phase} IN ('investigating','identified','monitoring','resolved')`,
    ),
    check('incident_updates_message_length', sql`length(${table.message}) BETWEEN 1 AND 1000`),
  ],
);

/**
 * Periods in which the monitor itself could not measure: most monitors failed for the same reason,
 * so the failure is the measurer's, not the services'. One measurer is Homora, each remote agent
 * another (`source_id`); `monitors` lists who failed.
 */
export const measurementIncidents = sqliteTable(
  'measurement_incidents',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    startedAt: integer('started_at').notNull(),
    endedAt: integer('ended_at'),
    reason: text('reason').notNull(),
    failing: integer('failing').notNull(),
    measured: integer('measured').notNull(),
    /** JSON array of `{ id, name, reason }` for each monitor that failed. */
    monitors: text('monitors').notNull().default('[]'),
    /** The remote agent that could not measure (ADR 0045); null is Homora itself. */
    sourceId: text('source_id'),
  },
  (table) => [index('measurement_incidents_started_idx').on(table.startedAt)],
);

/**
 * Scheduled maintenance of one service. While a window is open the service is not probed and its
 * checks are recorded as unknown, so they count neither as downtime nor as uptime and raise no alert.
 */
export const serviceMaintenance = sqliteTable(
  'service_maintenance',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    serviceId: integer('service_id')
      .notNull()
      .references(() => monitors.id, { onDelete: 'cascade' }),
    startsAt: integer('starts_at').notNull(),
    endsAt: integer('ends_at').notNull(),
    note: text('note').notNull().default(''),
  },
  (table) => [index('service_maintenance_service_idx').on(table.serviceId, table.startsAt)],
);

/**
 * Hourly counts of checks per service. Raw checks are kept for 30 days; this keeps the numbers
 * for about 100 so the 90-day heatmap and the "versus the previous period" comparison work.
 * Not tied to the check configuration: it is a long-term availability record, not a signature.
 */
export const serviceUptimeRollup = sqliteTable(
  'service_uptime_rollup',
  {
    serviceId: integer('service_id')
      .notNull()
      .references(() => monitors.id, { onDelete: 'cascade' }),
    hour: integer('hour').notNull(),
    up: integer('up').notNull().default(0),
    down: integer('down').notNull().default(0),
    unknown: integer('unknown').notNull().default(0),
  },
  (table) => [
    primaryKey({ columns: [table.serviceId, table.hour] }),
    index('service_uptime_rollup_hour_idx').on(table.hour),
  ],
);

/** Free-form labels on a service ("prod", "media"). Display and filtering only: they never affect checks. */
export const serviceTags = sqliteTable(
  'service_tags',
  {
    serviceId: integer('service_id')
      .notNull()
      .references(() => services.id, { onDelete: 'cascade' }),
    tag: text('tag').notNull(),
  },
  (table) => [primaryKey({ columns: [table.serviceId, table.tag] })],
);

/** Persisted in-app events; references are cleared when their source is removed. */
export const inboxNotifications = sqliteTable(
  'inbox_notifications',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    serviceId: integer('service_id').references(() => monitors.id, { onDelete: 'set null' }),
    incidentId: integer('incident_id').references(() => serviceIncidents.id, {
      onDelete: 'set null',
    }),
    kind: text('kind').notNull(),
    serviceName: text('service_name').notNull(),
    confirmedAt: integer('confirmed_at').notNull(),
    startedAt: integer('started_at').notNull(),
    endedAt: integer('ended_at'),
    reason: text('reason'),
    httpStatus: integer('http_status'),
    readAt: integer('read_at'),
    // An auto-approved agent proposal (ADR 0048): its Undo reverts this proposal.
    proposalId: text('proposal_id'),
  },
  (table) => [
    uniqueIndex('inbox_incident_kind_idx').on(table.incidentId, table.kind),
    index('inbox_confirmed_idx').on(table.confirmedAt, table.id),
    index('inbox_unread_idx').on(table.readAt),
  ],
);
