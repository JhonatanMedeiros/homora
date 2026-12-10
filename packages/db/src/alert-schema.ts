import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';
import { measurementIncidents, serviceIncidents } from './monitoring-schema.js';

/** Ordered routing policies; validated selectors and actions are stored as versioned JSON. */
export const alertRoutingRules = sqliteTable(
  'alert_routing_rules',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    priority: integer('priority').notNull(),
    enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
    selector: text('selector').notNull(),
    schedule: text('schedule'),
    grouping: text('grouping'),
    followUps: text('follow_ups'),
    action: text('action').notNull(),
  },
  (table) => [uniqueIndex('alert_routing_rules_priority_idx').on(table.priority)],
);

/** Durable notification work. The event contains no channel credentials or destination. */
export const alertDeliveryJobs = sqliteTable(
  'alert_delivery_jobs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    channelId: integer('channel_id').notNull(),
    groupId: integer('group_id').references(() => alertGroups.id, { onDelete: 'set null' }),
    followUpId: integer('follow_up_id').references(() => alertFollowUps.id, {
      onDelete: 'set null',
    }),
    decisionId: integer('decision_id').references(() => alertDecisions.id, {
      onDelete: 'set null',
    }),
    event: text('event').notNull(),
    kind: text('kind').notNull().default('event'),
    state: text('state').notNull().default('pending'),
    attempts: integer('attempts').notNull().default(0),
    firstAttemptAt: integer('first_attempt_at'),
    schedule: text('schedule'),
    dueAt: integer('due_at').notNull(),
    createdAt: integer('created_at').notNull(),
    leaseToken: text('lease_token'),
    leaseUntil: integer('lease_until'),
    finishedAt: integer('finished_at'),
    lastError: text('last_error'),
    silencedBy: integer('silenced_by'),
    resumedAt: integer('resumed_at'),
  },
  (table) => [
    index('alert_delivery_jobs_due_idx').on(table.state, table.dueAt),
    index('alert_delivery_jobs_channel_idx').on(table.channelId, table.state, table.id),
  ],
);

/** Each attempt records a safe outcome, never a remote response or credentials. */
export const alertDeliveryAttempts = sqliteTable(
  'alert_delivery_attempts',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    jobId: integer('job_id')
      .notNull()
      .references(() => alertDeliveryJobs.id, { onDelete: 'cascade' }),
    attemptedAt: integer('attempted_at').notNull(),
    result: text('result').notNull(),
    error: text('error'),
  },
  (table) => [index('alert_delivery_attempts_job_idx').on(table.jobId, table.id)],
);

/** Acknowledgement is tied to one incident and does not close it. */
export const alertIncidentAcknowledgements = sqliteTable('alert_incident_acknowledgements', {
  incidentId: integer('incident_id')
    .primaryKey()
    .references(() => serviceIncidents.id, { onDelete: 'cascade' }),
  actor: text('actor').notNull(),
  acknowledgedAt: integer('acknowledged_at').notNull(),
});

export const alertMeasurementAcknowledgements = sqliteTable('alert_measurement_acknowledgements', {
  incidentId: integer('incident_id')
    .primaryKey()
    .references(() => measurementIncidents.id, { onDelete: 'cascade' }),
  actor: text('actor').notNull(),
  acknowledgedAt: integer('acknowledged_at').notNull(),
});

/** Stable producer identities survive history cleanup, preventing source transitions from replaying. */
export const alertSourceEvents = sqliteTable('alert_source_events', {
  sourceKey: text('source_key').primaryKey(),
  observedAt: integer('observed_at').notNull(),
});

/** A time-limited notification suppression; it does not affect monitoring or maintenance. */
export const alertSilences = sqliteTable(
  'alert_silences',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    selector: text('selector').notNull(),
    reason: text('reason').notNull(),
    startsAt: integer('starts_at').notNull(),
    endsAt: integer('ends_at').notNull(),
    author: text('author').notNull(),
    cancelledAt: integer('cancelled_at'),
    cancelledBy: text('cancelled_by'),
  },
  (table) => [index('alert_silences_active_idx').on(table.startsAt, table.endsAt)],
);

/** A routing decision survives suppression and does not contain channel credentials. */
export const alertDecisions = sqliteTable(
  'alert_decisions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    event: text('event').notNull(),
    eventType: text('event_type').notNull(),
    severity: text('severity').notNull(),
    monitorId: integer('monitor_id'),
    groupId: integer('group_id'),
    ruleId: integer('rule_id'),
    silenceId: integer('silence_id'),
    openingDecisionId: integer('opening_decision_id'),
    outcome: text('outcome').notNull(),
    resumedAt: integer('resumed_at'),
    createdAt: integer('created_at').notNull(),
  },
  (table) => [index('alert_decisions_created_idx').on(table.createdAt, table.id)],
);

/** Notification groups express proximity and a shared configured key, not causation. */
export const alertGroups = sqliteTable(
  'alert_groups',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    channelId: integer('channel_id').notNull(),
    ruleId: integer('rule_id').notNull(),
    groupingKey: text('grouping_key').notNull(),
    state: text('state').notNull().default('open'),
    firstAt: integer('first_at').notNull(),
    lastAt: integer('last_at').notNull(),
    closesAt: integer('closes_at').notNull(),
    count: integer('count').notNull().default(1),
  },
  (table) => [
    index('alert_groups_lookup_idx').on(
      table.channelId,
      table.ruleId,
      table.groupingKey,
      table.state,
      table.closesAt,
    ),
  ],
);

export const alertGroupMembers = sqliteTable(
  'alert_group_members',
  {
    groupId: integer('group_id')
      .notNull()
      .references(() => alertGroups.id, { onDelete: 'cascade' }),
    decisionId: integer('decision_id')
      .notNull()
      .references(() => alertDecisions.id, { onDelete: 'cascade' }),
    joinedAt: integer('joined_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.groupId, table.decisionId] }),
    index('alert_group_members_decision_idx').on(table.decisionId),
  ],
);

/** A bounded scheduled step is attached to the original alert and, once known, its incident. */
export const alertFollowUps = sqliteTable(
  'alert_follow_ups',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    decisionId: integer('decision_id')
      .notNull()
      .references(() => alertDecisions.id, { onDelete: 'cascade' }),
    // Preserve the captured identity when an incident is deleted, so work cannot bind to another.
    incidentId: integer('incident_id'),
    measurementIncidentId: integer('measurement_incident_id'),
    channelId: integer('channel_id').notNull(),
    step: integer('step').notNull(),
    occurrence: integer('occurrence').notNull(),
    kind: text('kind').notNull(),
    deadlineAt: integer('deadline_at').notNull(),
    nextAttemptAt: integer('next_attempt_at').notNull(),
    schedule: text('schedule'),
    state: text('state').notNull().default('pending'),
    reason: text('reason'),
  },
  (table) => [
    uniqueIndex('alert_follow_ups_identity_idx').on(
      table.decisionId,
      table.step,
      table.occurrence,
      table.channelId,
    ),
    index('alert_follow_ups_due_idx').on(table.state, table.nextAttemptAt),
    index('alert_follow_ups_incident_idx').on(table.incidentId, table.state),
    index('alert_follow_ups_measurement_idx').on(table.measurementIncidentId, table.state),
  ],
);
