/**
 * Operational memory and runbooks. A monitor is referenced by a `uid` that dies with it, so a
 * later monitor that reuses the row id or the name is never taken for the old one.
 */
import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';
import { monitors } from './core-schema.js';
import { serviceIncidents } from './monitoring-schema.js';

export const knowledgeMonitors = sqliteTable('knowledge_monitors', {
  monitorId: integer('monitor_id')
    .primaryKey()
    .references(() => monitors.id, { onDelete: 'cascade' }),
  uid: text('uid').notNull().unique(),
});

/**
 * Where a monitor stood when an incident opened: the machine it runs on (or the address it is
 * checked at) and what it depended on. Incidents recorded before this existed have no row.
 */
export const knowledgeIncidentContext = sqliteTable('knowledge_incident_context', {
  incidentId: integer('incident_id')
    .primaryKey()
    .references(() => serviceIncidents.id, { onDelete: 'cascade' }),
  hostKey: text('host_key'),
  /** JSON array of the `uid`s of the monitors it depended on. */
  dependencies: text('dependencies').notNull().default('[]'),
});

export const knowledgeResolutions = sqliteTable(
  'knowledge_resolutions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    /** Cleared when the source history goes away; the record stays. */
    incidentId: integer('incident_id').references(() => serviceIncidents.id, {
      onDelete: 'set null',
    }),
    monitorUid: text('monitor_uid').notNull(),
    monitorName: text('monitor_name').notNull(),
    origin: text('origin').notNull(),
    startedAt: integer('started_at').notNull(),
    endedAt: integer('ended_at').notNull(),
    reason: text('reason').notNull(),
    httpStatus: integer('http_status'),
    failureClass: text('failure_class'),
    hostKey: text('host_key'),
    cause: text('cause').notNull().default('unknown'),
    diagnosis: text('diagnosis').notNull().default(''),
    solution: text('solution').notNull(),
    prevention: text('prevention').notNull().default(''),
    author: text('author').notNull(),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    uniqueIndex('knowledge_resolutions_incident_idx').on(table.incidentId),
    index('knowledge_resolutions_monitor_idx').on(table.monitorUid, table.endedAt),
    index('knowledge_resolutions_class_host_idx').on(
      table.failureClass,
      table.hostKey,
      table.endedAt,
    ),
    index('knowledge_resolutions_cause_idx').on(table.cause, table.endedAt),
    index('knowledge_resolutions_ended_idx').on(table.endedAt, table.id),
    index('knowledge_resolutions_created_idx').on(table.createdAt),
    check('knowledge_resolutions_solution', sql`length(${table.solution}) > 0`),
  ],
);

export const knowledgeResolutionDependencies = sqliteTable(
  'knowledge_resolution_dependencies',
  {
    resolutionId: integer('resolution_id')
      .notNull()
      .references(() => knowledgeResolutions.id, { onDelete: 'cascade' }),
    monitorUid: text('monitor_uid').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.resolutionId, table.monitorUid] }),
    index('knowledge_resolution_dependencies_uid_idx').on(table.monitorUid),
  ],
);

export const knowledgeRunbooks = sqliteTable(
  'knowledge_runbooks',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    /** Portable identity; also the target of `runbook:` references. */
    uid: text('uid').notNull().unique(),
    revision: integer('revision').notNull().default(1),
    /** Raised by every change, for optimistic concurrency. */
    version: integer('version').notNull().default(1),
    archivedAt: integer('archived_at'),
    createdAt: integer('created_at').notNull(),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [index('knowledge_runbooks_updated_idx').on(table.archivedAt, table.updatedAt)],
);

/** Immutable: an edit adds a row. */
export const knowledgeRunbookRevisions = sqliteTable(
  'knowledge_runbook_revisions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    runbookId: integer('runbook_id')
      .notNull()
      .references(() => knowledgeRunbooks.id, { onDelete: 'cascade' }),
    revision: integer('revision').notNull(),
    title: text('title').notNull(),
    purpose: text('purpose').notNull().default(''),
    applicability: text('applicability').notNull().default(''),
    instructions: text('instructions').notNull().default(''),
    /** JSON array of `{ id, title, detail }` in order. */
    steps: text('steps').notNull().default('[]'),
    author: text('author').notNull(),
    createdAt: integer('created_at').notNull(),
    sourceResolutionId: integer('source_resolution_id').references(() => knowledgeResolutions.id, {
      onDelete: 'set null',
    }),
  },
  (table) => [
    uniqueIndex('knowledge_revisions_number_idx').on(table.runbookId, table.revision),
    index('knowledge_revisions_source_idx').on(table.sourceResolutionId),
    index('knowledge_revisions_created_idx').on(table.createdAt),
  ],
);

export const knowledgeRunbookMonitors = sqliteTable(
  'knowledge_runbook_monitors',
  {
    runbookId: integer('runbook_id')
      .notNull()
      .references(() => knowledgeRunbooks.id, { onDelete: 'cascade' }),
    monitorId: integer('monitor_id')
      .notNull()
      .references(() => monitors.id, { onDelete: 'cascade' }),
  },
  (table) => [
    primaryKey({ columns: [table.runbookId, table.monitorId] }),
    index('knowledge_runbook_monitors_monitor_idx').on(table.monitorId),
  ],
);

export const knowledgeRuns = sqliteTable(
  'knowledge_runs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    runbookId: integer('runbook_id')
      .notNull()
      .references(() => knowledgeRunbooks.id, { onDelete: 'restrict' }),
    revision: integer('revision').notNull(),
    incidentId: integer('incident_id').references(() => serviceIncidents.id, {
      onDelete: 'set null',
    }),
    /** Sent by the client, so a repeated submission returns the run it already started. */
    startKey: text('start_key').notNull().unique(),
    startedBy: text('started_by').notNull(),
    startedAt: integer('started_at').notNull(),
    endedAt: integer('ended_at'),
    result: text('result'),
    notes: text('notes').notNull().default(''),
    updatedAt: integer('updated_at').notNull(),
    version: integer('version').notNull().default(1),
  },
  (table) => [
    uniqueIndex('knowledge_runs_active_idx')
      .on(table.runbookId, table.incidentId)
      .where(sql`${table.endedAt} IS NULL`),
    index('knowledge_runs_runbook_idx').on(table.runbookId, table.startedAt),
    index('knowledge_runs_incident_idx').on(table.incidentId),
    index('knowledge_runs_started_idx').on(table.startedAt),
    check(
      'knowledge_runs_result',
      sql`${table.result} IS NULL OR ${table.result} IN ('helped','not-helped','inconclusive','abandoned')`,
    ),
  ],
);

export const knowledgeRunSteps = sqliteTable(
  'knowledge_run_steps',
  {
    runId: integer('run_id')
      .notNull()
      .references(() => knowledgeRuns.id, { onDelete: 'cascade' }),
    stepId: text('step_id').notNull(),
    done: integer('done', { mode: 'boolean' }).notNull().default(false),
    note: text('note').notNull().default(''),
    updatedAt: integer('updated_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.runId, table.stepId] })],
);
